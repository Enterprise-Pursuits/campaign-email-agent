export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { suppressEmail } from "@/lib/email-sender";

/**
 * GET /api/unsubscribe?token={unsubscribe_token}
 *
 * One-click unsubscribe endpoint.
 *
 * Compliance:
 *  - CAN-SPAM 15 U.S.C. § 7704(a)(3): must be a single web page visit, no login required
 *  - Gmail/Yahoo 2024: List-Unsubscribe-Post header triggers a POST to this endpoint for one-click
 *  - Must process opt-out within 10 business days (CAN-SPAM) / 2 days (Gmail/Yahoo)
 *    — this endpoint processes it immediately
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return new Response(unsubscribePage("Invalid link", "This unsubscribe link is missing a token. Please contact the campaign directly."), {
        status: 400,
        headers: { "Content-Type": "text/html" },
      });
    }

    // Look up the email queue record by token
    const { data: queueItem, error } = await supabaseAdmin
      .from("email_queue")
      .select("id, supporters(email, first_name)")
      .eq("unsubscribe_token", token)
      .single();

    if (error || !queueItem) {
      return new Response(unsubscribePage("Already unsubscribed", "You are already unsubscribed, or this link has expired."), {
        status: 200,
        headers: { "Content-Type": "text/html" },
      });
    }

    const supporterRaw = Array.isArray(queueItem.supporters) ? queueItem.supporters[0] : queueItem.supporters;
    const supporter = supporterRaw as { email: string; first_name: string } | null;
    if (!supporter?.email) {
      return new Response(unsubscribePage("Error", "Could not process unsubscribe. Please contact the campaign directly."), {
        status: 400,
        headers: { "Content-Type": "text/html" },
      });
    }

    // Add to suppression list and mark supporter opted_in = false
    await suppressEmail(supporter.email, "unsubscribe_link");

    return new Response(
      unsubscribePage(
        "You've been unsubscribed",
        `${supporter.first_name}, you have been successfully removed from this mailing list. You will not receive further emails from this campaign.`
      ),
      { status: 200, headers: { "Content-Type": "text/html" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(unsubscribePage("Error", `An error occurred: ${message}. Please try again.`), {
      status: 500,
      headers: { "Content-Type": "text/html" },
    });
  }
}

/**
 * POST /api/unsubscribe?token={token}
 * Handles RFC 8058 one-click List-Unsubscribe-Post from Gmail/Yahoo.
 * Gmail sends: POST with body "List-Unsubscribe=One-Click"
 */
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token) return new Response("Missing token", { status: 400 });

  try {
    const { data: queueItem } = await supabaseAdmin
      .from("email_queue")
      .select("id, supporters(email)")
      .eq("unsubscribe_token", token)
      .single();

    const suppRaw = Array.isArray(queueItem?.supporters) ? queueItem.supporters[0] : queueItem?.supporters;
    const supporter = suppRaw as { email: string } | null;
    if (supporter?.email) {
      await suppressEmail(supporter.email, "unsubscribe_link");
    }

    return new Response("OK", { status: 200 });
  } catch {
    return new Response("Error", { status: 500 });
  }
}

function unsubscribePage(title: string, message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background: #f9fafb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .container { max-width: 480px; margin: 80px auto; background: white; border-radius: 8px; padding: 48px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); text-align: center; }
    h1 { font-size: 1.5rem; color: #111; margin-bottom: 16px; }
    p { color: #555; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
}
