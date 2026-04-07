/**
 * Political Campaign Email Compliance Validator
 *
 * Enforces rules derived from:
 *   - 52 U.S.C. § 30120 / 11 CFR 110.11  — FEC disclaimer requirements
 *   - 52 U.S.C. § 30124 / 11 CFR 110.16  — Fraudulent misrepresentation prohibition
 *   - 15 U.S.C. §§ 7701–7713 / 16 CFR Part 316 — CAN-SPAM Act
 *   - 18 U.S.C. § 594                    — Voter intimidation / suppression
 *   - Cal. Gov. Code §§ 84501–84504.3 + AB 2355 (2024) — California FPPC
 *   - Minn. Stat. § 211B.04              — Minnesota disclaimer
 *   - RCW 42.17A.320                     — Washington State PDC
 *   - Gmail/Yahoo 2024 bulk sender policy — deliverability hard requirements
 */

import type { GeneratedEmail, ComplianceResult, CampaignConfig } from "@/types";

// ── Placeholders that must appear in every generated email ──────────────────
const PLACEHOLDER_UNSUBSCRIBE = "{{UNSUBSCRIBE_LINK}}";
const PLACEHOLDER_PHYSICAL_ADDRESS = "{{PHYSICAL_ADDRESS}}";
const AI_DISCLOSURE_TEXT = "This email was generated or substantially altered using artificial intelligence.";

// ── False-claim signal patterns ──────────────────────────────────────────────
const FALSE_CLAIM_PATTERNS: RegExp[] = [
  /\b(guaranteed|100%\s+proven|scientific\s+fact\s+that|studies\s+prove\s+that|experts\s+all\s+agree)\b/i,
  /\[INSERT\s+STATISTIC\]/i,
  /\[FAKE\s+POLL\]/i,
  /\[PLACEHOLDER\]/i,
  /\bpolling\s+shows\s+\d+%\b/i,           // invented poll numbers
  /\baccording\s+to\s+\[.*?\]\b/i,         // unresolved citation bracket
];

// ── Voter suppression / intimidation patterns (18 U.S.C. § 594) ─────────────
const VOTER_SUPPRESSION_PATTERNS: RegExp[] = [
  /polls?\s+(are\s+)?closed?\s+early/i,
  /election\s+day\s+(has\s+been\s+)?(moved|changed|rescheduled)/i,
  /voting\s+(by\s+)?(text|phone|online)\s+is\s+(now\s+)?allowed/i,
  /republicans?\s+(vote|voting)\s+on\s+(wednesday|tuesday|monday)/i,
  /democrats?\s+(vote|voting)\s+on\s+(wednesday|thursday|monday)/i,
  /your\s+polling\s+place\s+has\s+been\s+closed/i,
  /you\s+(do\s+not\s+need\s+to\s+vote|don't\s+need\s+to\s+vote)/i,
  /(id\s+is\s+not|no\s+id)\s+required\s+to\s+vote/i,   // could be false in states that DO require it
];

// ── False impersonation / misrepresentation patterns (52 U.S.C. § 30124) ────
const IMPERSONATION_PATTERNS: RegExp[] = [
  /on\s+behalf\s+of\s+(senator|congressman|representative|governor)\s+\w+\s*,?\s*(I|we)/i,
  /this\s+(message|email|ad)\s+(is\s+)?authorized\s+by\s+\[.*?\]/i,  // unresolved placeholder
  /\[candidate\s+name\]/i,
  /\[opponent\s+name\]/i,
];

// ── Deceptive subject line patterns (CAN-SPAM § 7704(a)(2)) ─────────────────
const DECEPTIVE_SUBJECT_PATTERNS: RegExp[] = [
  /^re:/i,                          // False reply thread
  /^fwd:/i,                         // False forward
  /^fw:/i,                          // Alt forward prefix
  /\[action\s+required\]/i,         // False urgency
  /your\s+account\s+(has\s+been\s+)?(suspended|compromised)/i,
  /you\s+(have\s+been\s+)?(selected|chosen|won)/i,
  /final\s+notice/i,                // False final notice
];

// ── State codes with stricter rules than FEC baseline ────────────────────────
const STRICT_DISCLAIMER_STATES = new Set(["CA", "MN", "WA", "CO"]);

// ── Main validator ────────────────────────────────────────────────────────────
export function runComplianceChecks(
  email: GeneratedEmail,
  config: CampaignConfig
): ComplianceResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const bodyLower = email.body.toLowerCase();
  const subjectLower = email.subject.toLowerCase();
  const stateUpper = (config.state ?? "").toUpperCase();

  // ── BLOCK 1: FEC / FEDERAL DISCLAIMER (11 CFR 110.11) ──────────────────────

  // 1a. "Paid for by [full committee name]" must be present verbatim
  const paidForByPhrase = `paid for by ${config.paid_for_by.toLowerCase()}`;
  const hasPaidForBy = bodyLower.includes(paidForByPhrase);

  if (!hasPaidForBy) {
    // Looser fallback: check if at least "paid for by" is present
    if (!bodyLower.includes("paid for by")) {
      errors.push(
        `[FEC 11 CFR 110.11] Missing "Paid for by" disclosure. ` +
        `Footer must include exactly: "Paid for by ${config.paid_for_by}"`
      );
    } else {
      // "Paid for by" present but committee name may be wrong/abbreviated
      warnings.push(
        `[FEC 11 CFR 110.11] "Paid for by" found but full committee name ` +
        `"${config.paid_for_by}" not detected. Verify the footer uses the exact FEC-registered name.`
      );
    }
  }

  // 1b. Unauthorized committees must include "not authorized by any candidate" (52 U.S.C. § 30120)
  if (config.committee_type === "unauthorized") {
    const notAuthorizedPhrases = [
      "not authorized by any candidate",
      "not authorized by any candidate's committee",
      "not authorized by any candidate or candidate's committee",
    ];
    const hasNotAuthorized = notAuthorizedPhrases.some((p) => bodyLower.includes(p));
    if (!hasNotAuthorized) {
      errors.push(
        `[52 U.S.C. § 30120 / 11 CFR 110.11(b)(3)] This committee is marked as "unauthorized." ` +
        `The footer must include verbatim: "not authorized by any candidate or candidate's committee"`
      );
    }
  }

  // ── BLOCK 2: CAN-SPAM REQUIREMENTS (15 U.S.C. § 7704) ──────────────────────

  // 2a. Unsubscribe mechanism must be present
  if (!email.body.includes(PLACEHOLDER_UNSUBSCRIBE)) {
    errors.push(
      `[CAN-SPAM 15 U.S.C. § 7704(a)(3)] Missing {{UNSUBSCRIBE_LINK}} placeholder. ` +
      `Every email must include a clear, single-step opt-out mechanism.`
    );
  }

  // 2b. Physical mailing address must be present (street address or PO Box)
  const hasAddressPlaceholder = email.body.includes(PLACEHOLDER_PHYSICAL_ADDRESS);
  const hasLiteralAddress =
    /\b(P\.?O\.?\s+Box\s+\d+|\d+\s+\w+\s+(St|Ave|Blvd|Dr|Rd|Lane|Way|Court|Ct|Place|Pl)\.?)/i.test(email.body);

  if (!hasAddressPlaceholder && !hasLiteralAddress) {
    errors.push(
      `[CAN-SPAM 15 U.S.C. § 7704(a)(5) / 16 CFR § 316.2] Missing physical mailing address. ` +
      `Include {{PHYSICAL_ADDRESS}} in the footer, or the campaign's street address or registered PO Box. ` +
      `A PO Box registered with USPS is explicitly acceptable under 16 CFR § 316.2(p).`
    );
  }

  // 2c. Deceptive subject lines (15 U.S.C. § 7704(a)(2))
  for (const pattern of DECEPTIVE_SUBJECT_PATTERNS) {
    if (pattern.test(email.subject)) {
      errors.push(
        `[CAN-SPAM 15 U.S.C. § 7704(a)(2)] Potentially deceptive subject line: "${email.subject}". ` +
        `Pattern matched: ${pattern.source}. Subject lines must not mislead about the message's content or origin.`
      );
    }
  }

  // ── BLOCK 3: VOTER SUPPRESSION / INTIMIDATION (18 U.S.C. § 594) ─────────────

  for (const pattern of VOTER_SUPPRESSION_PATTERNS) {
    if (pattern.test(email.body) || pattern.test(email.subject)) {
      errors.push(
        `[18 U.S.C. § 594 — VOTER SUPPRESSION RISK] Pattern detected: "${pattern.source}". ` +
        `Political emails must never include false information about voting times, locations, procedures, ` +
        `or eligibility. This may constitute a federal crime. Remove or verify this content before sending.`
      );
    }
  }

  // ── BLOCK 4: FALSE CLAIMS / FABRICATED CONTENT ───────────────────────────────

  for (const pattern of FALSE_CLAIM_PATTERNS) {
    if (pattern.test(email.body) || pattern.test(email.subject)) {
      errors.push(
        `[FEC / False Claims] Potentially unverifiable or fabricated claim detected. ` +
        `Pattern: "${pattern.source}". Remove invented statistics, unresolved placeholders, ` +
        `or unverified poll numbers. The AI system is prohibited from inventing these — ` +
        `a hallucination may have occurred. Verify before approving.`
      );
    }
  }

  // ── BLOCK 5: FALSE IMPERSONATION (52 U.S.C. § 30124 / 11 CFR 110.16) ────────

  for (const pattern of IMPERSONATION_PATTERNS) {
    if (pattern.test(email.body)) {
      errors.push(
        `[52 U.S.C. § 30124 / 11 CFR 110.16 — MISREPRESENTATION RISK] ` +
        `Pattern suggests the email may misrepresent who authorized or sent it. ` +
        `Pattern: "${pattern.source}". Fraudulent misrepresentation of candidate authorization ` +
        `is a federal campaign finance violation. Verify attribution before approving.`
      );
    }
  }

  // ── BLOCK 6: AI-GENERATED CONTENT DISCLOSURE ──────────────────────────────────

  const hasAiDisclosure =
    email.body.toLowerCase().includes("generated") &&
    email.body.toLowerCase().includes("artificial intelligence");

  // California AB 2355 (effective Jan 1, 2025): mandatory for CA political committees
  if (stateUpper === "CA" && config.include_ai_disclosure && !hasAiDisclosure) {
    errors.push(
      `[California AB 2355, effective Jan 1, 2025] This campaign is in California. ` +
      `Political advertisements generated or substantially altered using AI must include: ` +
      `"${AI_DISCLOSURE_TEXT}" — This is a legal requirement, not optional.`
    );
  } else if (config.include_ai_disclosure && !hasAiDisclosure) {
    warnings.push(
      `[AI Disclosure — Best Practice / State Law] AI-generated content disclosure is enabled ` +
      `but not detected in the email body. Add: "${AI_DISCLOSURE_TEXT}". ` +
      `Required in CA (AB 2355), MN (§ 211B.16), and recommended federally ` +
      `per FEC Interpretive Rule (89 Fed. Reg. 79,012, Sept. 2024).`
    );
  }

  // ── BLOCK 7: CANDIDATE IDENTIFICATION ────────────────────────────────────────

  const namePresent =
    bodyLower.includes(config.candidate_name.toLowerCase()) ||
    bodyLower.includes(config.campaign_name.toLowerCase());

  if (!namePresent) {
    errors.push(
      `[FEC 11 CFR 110.11 — Sender Identification] Candidate name "${config.candidate_name}" ` +
      `or campaign name "${config.campaign_name}" not found in body. ` +
      `The sender must be clearly identified in every political communication.`
    );
  }

  // ── BLOCK 8: STATE-SPECIFIC RULES ────────────────────────────────────────────

  // Minnesota § 211B.04: requires "Prepared and paid for by" (not just "Paid for by")
  if (stateUpper === "MN") {
    const hasMnFormat = bodyLower.includes("prepared and paid for by");
    if (!hasMnFormat) {
      errors.push(
        `[Minn. Stat. § 211B.04] Minnesota requires "Prepared and paid for by ${config.paid_for_by}" ` +
        `— not just "Paid for by". Update the footer to match the exact Minnesota statutory language.`
      );
    }
  }

  // Washington RCW 42.17A.320: 100-email threshold (lower than FEC's 500)
  if (stateUpper === "WA") {
    warnings.push(
      `[RCW 42.17A.320 — Washington PDC] Washington State requires disclaimers on ` +
      `100 or more substantially similar emails within 30 days (vs. FEC's 500-email threshold). ` +
      `Ensure the Washington PDC disclaimer requirements are met for all WA state-race communications.`
    );
    // WA also requires party preference for candidates
    warnings.push(
      `[RCW 42.17A.320 — WA Party Preference] Washington State requires the candidate's party ` +
      `preference to be included in the disclaimer for state-level races.`
    );
  }

  // California FPPC: 8-point minimum font (can't enforce in plain text, but warn)
  if (stateUpper === "CA") {
    warnings.push(
      `[Cal. Gov. Code § 84504 — FPPC] California requires the disclaimer to be in ` +
      `no less than 8-point font in a contrasting color. ` +
      `Verify this is enforced in your HTML email template before sending.`
    );
  }

  // Colorado: spending threshold reminder
  if (stateUpper === "CO") {
    warnings.push(
      `[C.R.S. § 1-45-108.3 — Colorado] Disclaimer requirements apply when annual expenditures ` +
      `exceed $1,000. Ensure your campaign has crossed this threshold before relying on disclaimer compliance.`
    );
  }

  // ── BLOCK 9: DELIVERABILITY / QUALITY WARNINGS ───────────────────────────────

  if (email.subject.length > 70) {
    warnings.push(
      `Subject line is ${email.subject.length} characters — most email clients truncate after 60–70. Shorten it.`
    );
  }

  if (!email.preview_text || email.preview_text.length < 20) {
    warnings.push(
      `Preview text is missing or very short. Gmail and Yahoo display 80–100 characters of preview text. ` +
      `This affects open rates significantly.`
    );
  }

  if (!email.cta_text) {
    warnings.push(
      `No call-to-action text found. Political emails perform best with a single, clear CTA.`
    );
  }

  const wordCount = email.body.split(/\s+/).length;
  if (wordCount < 80) {
    warnings.push(`Email body is short (${wordCount} words). Consider adding context.`);
  }
  if (wordCount > 600) {
    warnings.push(
      `Email body is long (${wordCount} words). Political emails perform best under 400 words.`
    );
  }

  // Gmail/Yahoo 2024 bulk sender: List-Unsubscribe header best practice
  warnings.push(
    `[Gmail/Yahoo 2024 Bulk Sender Policy] Ensure your ESP sends a "List-Unsubscribe" header ` +
    `with a one-click URL. Gmail requires this for bulk senders (5,000+/day). ` +
    `Opt-outs via this header must be honored within 2 days (stricter than CAN-SPAM's 10 business days).`
  );

  return {
    passed: errors.length === 0,
    errors,
    warnings,
  };
}

// ── Standalone helpers (used by other modules) ────────────────────────────────

/**
 * Build the required FEC-compliant footer block.
 * Call this to generate the standard footer template for any campaign email.
 */
export function buildComplianceFooter(config: CampaignConfig): string {
  const paidForLine =
    config.committee_type === "unauthorized"
      ? `Paid for by ${config.paid_for_by} and not authorized by any candidate or candidate's committee.`
      : config.state?.toUpperCase() === "MN"
      ? `Prepared and paid for by ${config.paid_for_by}.`
      : `Paid for by ${config.paid_for_by}.`;

  const aiLine = config.include_ai_disclosure ? `\n${AI_DISCLOSURE_TEXT}` : "";

  return (
    `\n\n---\n` +
    `${paidForLine}\n` +
    `${PLACEHOLDER_PHYSICAL_ADDRESS}\n` +
    `To unsubscribe: ${PLACEHOLDER_UNSUBSCRIBE}` +
    aiLine
  );
}
