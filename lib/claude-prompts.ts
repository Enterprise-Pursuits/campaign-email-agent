import Anthropic from "@anthropic-ai/sdk";
import type {
  ScoredSupporter,
  EmailStrategy,
  CampaignPhase,
  GeneratedEmail,
  CampaignConfig,
} from "@/types";
import { getPhaseLabel, getSegmentLabel, getObjectiveLabel } from "./strategy";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

function buildPrompt(
  supporter: ScoredSupporter,
  strategy: EmailStrategy,
  phase: CampaignPhase,
  config: CampaignConfig
): string {
  const topIssues = supporter.issue_tags.slice(0, 3).join(", ") || "general campaign issues";
  const donorHistory =
    supporter.total_donated > 0
      ? `Past donor — $${supporter.total_donated} total lifetime giving`
      : "No donation history";
  const volunteerHistory =
    supporter.volunteer_hours > 0
      ? `${supporter.volunteer_hours} volunteer hours logged`
      : "No volunteer history";
  const lastAction = supporter.last_action_type
    ? `Most recent action: ${supporter.last_action_type.replace(/_/g, " ")}`
    : "No recent action on record";

  return `You are a senior political campaign email strategist writing a targeted email for the ${getPhaseLabel(phase)} phase.

CAMPAIGN INFORMATION:
- Campaign: ${config.campaign_name}
- Candidate: ${config.candidate_name}
- Paid for by: ${config.paid_for_by}

SUPPORTER PROFILE:
- Name: ${supporter.first_name} (do NOT use last name — use first name only)
- District: ${supporter.district}, ${supporter.city}, ${supporter.state}
- VAN Support Score: ${supporter.support_score}/5 (1=strong supporter, 5=strong opponent)
- Segment: ${getSegmentLabel(supporter.segment)}
- Turnout likelihood: ${supporter.turnout_score}%
- Issue priorities: ${topIssues}
- ${donorHistory}
- ${volunteerHistory}
- ${lastAction}
- Events attended: ${supporter.events_attended}
- Engagement recency score: ${supporter.recency_score}/100

EMAIL STRATEGY:
- Objective: ${getObjectiveLabel(strategy.objective)}
- Political framing: ${strategy.framing}
- Urgency level: ${strategy.urgency}
- Personalization focus: ${strategy.personalization_focus.join(", ")}

PHASE CONTEXT:
${strategy.phase_context}

WRITING RULES (strictly enforced):
1. Use first name only ("${supporter.first_name}"), not "Dear [Name]"
2. Write in a direct, authentic political voice — not corporate marketing
3. Mirror the supporter's issue priorities (${topIssues}) in the message
4. Match urgency to phase: ${strategy.urgency}
5. The call-to-action should be singular and specific — one clear ask
6. Do NOT invent statistics, polling numbers, or endorsements
7. Do NOT use generic filler phrases like "I'm reaching out today" or "I hope this finds you well"
8. Do NOT misrepresent voting procedures, polling dates, polling locations, or voter eligibility rules

REQUIRED LEGAL FOOTER (copy this exactly at the bottom of the body — do not omit any line):
---
${config.committee_type === "unauthorized"
  ? `Paid for by ${config.paid_for_by} and not authorized by any candidate or candidate's committee.`
  : config.state?.toUpperCase() === "MN"
  ? `Prepared and paid for by ${config.paid_for_by}.`
  : `Paid for by ${config.paid_for_by}.`}
{{PHYSICAL_ADDRESS}}
To unsubscribe: {{UNSUBSCRIBE_LINK}}${config.include_ai_disclosure ? "\nThis email was generated or substantially altered using artificial intelligence." : ""}

Return ONLY valid JSON with no markdown, no code fences, and no additional text:
{
  "subject": "compelling subject line, 50-65 characters",
  "preview_text": "preview text shown in inbox, 80-100 characters",
  "body": "full email body with HTML-friendly line breaks using \\n\\n between paragraphs. Must include {{UNSUBSCRIBE_LINK}} and Paid for by disclosure in footer.",
  "cta_text": "button or link text, 3-6 words",
  "cta_url_placeholder": "{{CTA_URL}}",
  "rationale": "1-2 sentences explaining why this message fits this supporter's profile and phase",
  "compliance_notes": ["any important compliance considerations or items the reviewer should verify"]
}`;
}

export async function generateEmail(
  supporter: ScoredSupporter,
  strategy: EmailStrategy,
  phase: CampaignPhase,
  config: CampaignConfig
): Promise<GeneratedEmail> {
  const prompt = buildPrompt(supporter, strategy, phase, config);

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  const rawText = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b as { type: "text"; text: string }).text)
    .join("");

  let parsed: GeneratedEmail;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // If Claude wrapped in markdown fences, strip them
    const fenceStripped = rawText.replace(/^```(?:json)?\s*/m, "").replace(/\s*```$/m, "").trim();
    parsed = JSON.parse(fenceStripped);
  }

  return parsed;
}
