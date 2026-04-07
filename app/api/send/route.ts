export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { sendEmail, isSuppressed } from "@/lib/email-sender";
import type { CampaignConfig } from "@/types";

/**
 * POST /api/send
 * Body: { queue_ids: string[] }  — send one or more approved emails
 *
 * Only sends emails with status = "approved" and compliance_passed = true.
 * Checks suppression list before each send.
 * Updates status to "sent" and records sent_at timestamp.
 *
 * Rate limiting note: Resend free tier is 100 emails/day.
 * For production volume, upgrade to Resend Pro or use SendGrid.
 */
export async function POST(request: Request) {
  try {
    const { queue_ids } = await request.json();

    if (!queue_ids?.length) {
      return NextResponse.json({ error: "queue_ids array is required" }, { status: 400 });
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { error: "RESEND_API_KEY not configured. Add it to .env.local to enable sending." },
        { status: 503 }
      );
    }

    // Load campaign config
    const { data: configData } = await supabaseAdmin
      .from("campaign_config")
      .select("*")
      .limit(1)
      .single();

    const config: CampaignConfig = configData ?? {
      campaign_name: process.env.CAMPAIGN_NAME ?? "Smith for Congress",
      candidate_name: process.env.CANDIDATE_NAME ?? "Jane Smith",
      current_phase: "pre_launch",
      election_date: process.env.ELECTION_DATE ?? "2026-11-03",
      paid_for_by: process.env.PAID_FOR_BY ?? "Smith for Congress",
      physical_address: process.env.CAMPAIGN_PHYSICAL_ADDRESS ?? "P.O. Box 1234, Springfield, IL 62701",
      website_url: process.env.CAMPAIGN_WEBSITE ?? "https://smithforcongress.com",
      unsubscribe_url: "{{UNSUBSCRIBE_LINK}}",
      committee_type: "authorized",
      is_federal_race: true,
      state: process.env.CAMPAIGN_STATE ?? "IL",
      include_ai_disclosure: true,
    };

    // Load the queued emails with supporter info
    const { data: queueItems, error: queueError } = await supabaseAdmin
      .from("email_queue")
      .select(`
        id, subject, body, cta_text, cta_url, unsubscribe_token,
        status, compliance_passed,
        supporters (first_name, last_name, email)
      `)
      .in("id", queue_ids);

    if (queueError) throw new Error(queueError.message);
    if (!queueItems?.length) {
      return NextResponse.json({ error: "No queue items found" }, { status: 404 });
    }

    const results = [];

    for (const item of queueItems) {
      const supporterRaw = Array.isArray(item.supporters) ? item.supporters[0] : item.supporters;
      const supporter = supporterRaw as { first_name: string; last_name: string; email: string } | null;

      // Skip if not in correct state
      if (item.status !== "approved") {
        results.push({ id: item.id, skipped: true, reason: `Status is "${item.status}" — must be "approved"` });
        continue;
      }
      if (!item.compliance_passed) {
        results.push({ id: item.id, skipped: true, reason: "Compliance check failed — fix errors first" });
        continue;
      }
      if (!supporter?.email) {
        results.push({ id: item.id, skipped: true, reason: "No supporter email found" });
        continue;
      }

      // Suppression check
      const suppressed = await isSuppressed(supporter.email);
      if (suppressed) {
        results.push({ id: item.id, skipped: true, reason: `${supporter.email} is on the suppression list` });

        // Mark as rejected so it doesn't appear in the pending queue again
        await supabaseAdmin
          .from("email_queue")
          .update({ status: "rejected" })
          .eq("id", item.id);
        continue;
      }

      try {
        const resendId = await sendEmail({
          queue_id: item.id,
          to_email: supporter.email,
          to_name: `${supporter.first_name} ${supporter.last_name}`,
          subject: item.subject,
          body: item.body,
          unsubscribe_token: item.unsubscribe_token,
          config,
          cta_url: item.cta_url,
        });

        // Update status
        await supabaseAdmin
          .from("email_queue")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .eq("id", item.id);

        results.push({ id: item.id, sent: true, resend_id: resendId, to: supporter.email });
      } catch (sendErr) {
        const msg = sendErr instanceof Error ? sendErr.message : "Send failed";
        results.push({ id: item.id, sent: false, error: msg });
      }
    }

    const sentCount = results.filter((r) => r.sent).length;
    const skippedCount = results.filter((r) => r.skipped).length;
    const failedCount = results.filter((r) => !r.sent && !r.skipped).length;

    return NextResponse.json({ results, sent: sentCount, skipped: skippedCount, failed: failedCount });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
