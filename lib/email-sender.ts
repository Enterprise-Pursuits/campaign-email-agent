/**
 * Email Sender — Resend integration
 *
 * Resend free tier: 3,000 emails/month, 100/day
 * Resend auto-handles DKIM signing when you verify your domain.
 * https://resend.com/docs/send-with-nodejs
 *
 * Spam rule compliance implemented here:
 *   - List-Unsubscribe header (RFC 2369 + Gmail/Yahoo 2024 bulk sender mandate)
 *   - List-Unsubscribe-Post header (one-click, RFC 8058)
 *   - Suppression list check before every send
 *   - Placeholder resolution ({{UNSUBSCRIBE_LINK}}, {{PHYSICAL_ADDRESS}}, {{CTA_URL}})
 *   - Hard bounce / complaint handling delegated to Resend webhook
 */

import { Resend } from "resend";
import { supabaseAdmin } from "./supabase";
import type { CampaignConfig } from "@/types";

const resend = new Resend(process.env.RESEND_API_KEY);

export interface SendPayload {
  queue_id: string;
  to_email: string;
  to_name: string;
  subject: string;
  body: string;
  unsubscribe_token: string;
  config: CampaignConfig;
  cta_url?: string;
}

/**
 * Check whether an email address is on the suppression list.
 * Must pass before any send. CAN-SPAM 15 U.S.C. § 7704(a)(4).
 */
export async function isSuppressed(email: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("suppression_list")
    .select("id")
    .eq("email", email.toLowerCase())
    .limit(1)
    .single();
  return !!data;
}

/**
 * Add an email address to the suppression list.
 * Called by the unsubscribe endpoint and bounce/complaint webhooks.
 */
export async function suppressEmail(
  email: string,
  source: "unsubscribe_link" | "manual" | "bounce" | "complaint" = "unsubscribe_link"
): Promise<void> {
  await supabaseAdmin
    .from("suppression_list")
    .upsert({ email: email.toLowerCase(), source }, { onConflict: "email" });

  // Also mark opted_in = false on the supporter record
  await supabaseAdmin
    .from("supporters")
    .update({ opted_in: false, updated_at: new Date().toISOString() })
    .eq("email", email.toLowerCase());
}

/**
 * Resolve all template placeholders in an email body before sending.
 */
function resolvePlaceholders(
  body: string,
  params: {
    unsubscribeUrl: string;
    physicalAddress: string;
    ctaUrl: string;
  }
): string {
  return body
    .replace(/\{\{UNSUBSCRIBE_LINK\}\}/g, params.unsubscribeUrl)
    .replace(/\{\{PHYSICAL_ADDRESS\}\}/g, params.physicalAddress)
    .replace(/\{\{CTA_URL\}\}/g, params.ctaUrl);
}

/**
 * Convert plain-text email body (with \n\n paragraphs) to minimal HTML.
 * Keeps it simple — no heavy template frameworks on the free tier.
 */
function bodyToHtml(plainText: string, ctaText: string, ctaUrl: string): string {
  const paragraphs = plainText
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      // Detect the footer separator
      if (p.startsWith("---")) {
        return `<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />`;
      }
      // Detect the CTA (usually a line starting with a URL or a short action phrase before the footer)
      return `<p style="margin:0 0 16px;line-height:1.6;color:#1a1a1a;">${p.replace(/\n/g, "<br/>")}</p>`;
    })
    .join("\n");

  const ctaButton = ctaUrl && ctaText
    ? `<div style="margin:24px 0;">
        <a href="${ctaUrl}"
           style="display:inline-block;background:#c41e3a;color:#ffffff;padding:12px 28px;
                  border-radius:6px;font-weight:700;text-decoration:none;font-size:15px;">
          ${ctaText}
        </a>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;
                      box-shadow:0 1px 3px rgba(0,0,0,0.08);padding:40px 48px;">
          <tr><td>
            ${paragraphs}
            ${ctaButton}
          </td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Send a single approved email via Resend.
 * Returns the Resend message ID on success.
 *
 * Spam-avoidance measures applied here:
 *  1. Suppression check — never send to opted-out addresses
 *  2. List-Unsubscribe header — required by Gmail/Yahoo for bulk senders (2024)
 *  3. List-Unsubscribe-Post header — enables one-click unsubscribe (RFC 8058)
 *  4. Placeholder resolution — no broken {{TOKEN}} strings in final email
 *  5. HTML + plain-text multipart — avoids spam scoring for HTML-only emails
 *  6. From address uses campaign domain (DKIM signed by Resend after domain verification)
 */
export async function sendEmail(payload: SendPayload): Promise<string> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://yourapp.vercel.app";
  const unsubscribeUrl = `${baseUrl}/api/unsubscribe?token=${payload.unsubscribe_token}`;
  const ctaUrl = payload.cta_url ?? payload.config.website_url;
  const fromEmail = process.env.FROM_EMAIL ?? `campaign@${process.env.RESEND_DOMAIN ?? "yourdomain.com"}`;
  const fromName = payload.config.campaign_name;

  // 1. Suppression check — hard stop
  const suppressed = await isSuppressed(payload.to_email);
  if (suppressed) {
    throw new Error(`${payload.to_email} is on the suppression list. Send blocked.`);
  }

  // 2. Resolve placeholders
  const resolvedBody = resolvePlaceholders(payload.body, {
    unsubscribeUrl,
    physicalAddress: payload.config.physical_address,
    ctaUrl,
  });

  // 3. Build HTML version
  const htmlBody = bodyToHtml(resolvedBody, payload.body.includes("cta_text") ? "" : "", ctaUrl);

  // 4. Send via Resend with full compliance headers
  const result = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: [`${payload.to_name} <${payload.to_email}>`],
    subject: payload.subject,
    text: resolvedBody,   // Plain-text version (multipart/alternative)
    html: htmlBody,       // HTML version
    headers: {
      // List-Unsubscribe: Gmail/Yahoo 2024 bulk sender mandate (RFC 2369)
      // One-click unsubscribe via mailto + https — honors opt-out within 2 days (stricter than CAN-SPAM's 10 days)
      "List-Unsubscribe": `<${unsubscribeUrl}>, <mailto:unsubscribe@${process.env.RESEND_DOMAIN ?? "yourdomain.com"}?subject=unsubscribe>`,
      // List-Unsubscribe-Post: enables one-click in Gmail (RFC 8058)
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      // Precedence: bulk — signals to mail servers this is a bulk mailing (not a transactional/personal email)
      // Reduces the chance of out-of-office replies and reduces spam scoring for bulk patterns
      "Precedence": "bulk",
      // X-Campaign: for your own tracking and ISP feedback loops
      "X-Campaign": payload.config.campaign_name,
    },
    tags: [
      { name: "campaign", value: payload.config.campaign_name.replace(/[^a-zA-Z0-9_-]/g, "_") },
      { name: "queue_id", value: payload.queue_id },
    ],
  });

  if (result.error) {
    throw new Error(`Resend error: ${result.error.message}`);
  }

  return result.data?.id ?? "sent";
}
