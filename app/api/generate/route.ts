export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { scoreSupporter } from "@/lib/scorer";
import { selectStrategy } from "@/lib/strategy";
import { generateEmail } from "@/lib/claude-prompts";
import { runComplianceChecks } from "@/lib/compliance";
import type { CampaignPhase, CampaignConfig, RawSupporter } from "@/types";

interface GenerateRequest {
  supporter_ids: string[];
  phase: CampaignPhase;
}

export async function POST(request: Request) {
  try {
    const body: GenerateRequest = await request.json();
    const { supporter_ids, phase } = body;

    if (!supporter_ids?.length || !phase) {
      return NextResponse.json(
        { error: "supporter_ids and phase are required" },
        { status: 400 }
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
      current_phase: phase,
      election_date: process.env.ELECTION_DATE ?? "2026-11-03",
      paid_for_by: process.env.PAID_FOR_BY ?? "Smith for Congress",
      website_url: process.env.CAMPAIGN_WEBSITE ?? "https://smithforcongress.com",
      unsubscribe_url: "{{UNSUBSCRIBE_LINK}}",
    };

    // Load supporters
    const { data: supportersData, error: supError } = await supabaseAdmin
      .from("supporters")
      .select("*")
      .in("id", supporter_ids)
      .eq("opted_in", true);

    if (supError) throw new Error(supError.message);
    if (!supportersData?.length) {
      return NextResponse.json({ error: "No opted-in supporters found" }, { status: 404 });
    }

    const results = [];

    for (const raw of supportersData as RawSupporter[]) {
      // Layer 1: Score
      const scored = scoreSupporter(raw, config.election_date);

      // Layer 2: Strategy
      const strategy = selectStrategy(phase, scored);

      // Layer 3: Generate with Claude
      const generated = await generateEmail(scored, strategy, phase, config);

      // Compliance check
      const compliance = runComplianceChecks(generated, config);

      // Store in email_queue
      const queueRecord = {
        supporter_id: raw.id,
        campaign_phase: phase,
        objective: strategy.objective,
        segment: scored.segment,
        subject: generated.subject,
        preview_text: generated.preview_text,
        body: generated.body,
        cta_text: generated.cta_text,
        cta_url: generated.cta_url_placeholder,
        rationale: generated.rationale,
        compliance_passed: compliance.passed,
        compliance_notes: [
          ...compliance.errors.map((e) => `ERROR: ${e}`),
          ...compliance.warnings.map((w) => `WARN: ${w}`),
          ...(generated.compliance_notes ?? []),
        ],
        status: compliance.passed ? "pending" : "rejected",
      };

      const { data: queued, error: qError } = await supabaseAdmin
        .from("email_queue")
        .insert(queueRecord)
        .select()
        .single();

      if (qError) throw new Error(qError.message);

      results.push({
        supporter: {
          id: raw.id,
          name: `${raw.first_name} ${raw.last_name}`,
          email: raw.email,
          segment: scored.segment,
        },
        strategy: {
          objective: strategy.objective,
          framing: strategy.framing,
          urgency: strategy.urgency,
        },
        generated,
        compliance,
        queue_id: queued.id,
      });
    }

    return NextResponse.json({ results, generated: results.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PATCH /api/generate — approve or reject queued email
export async function PATCH(request: Request) {
  try {
    const { queue_id, status } = await request.json();
    if (!["approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "status must be approved or rejected" }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from("email_queue")
      .update({ status })
      .eq("id", queue_id);

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, queue_id, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET /api/generate — fetch email queue
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") ?? "20");

    let query = supabaseAdmin
      .from("email_queue")
      .select(`
        *,
        supporters (first_name, last_name, email, district, segment)
      `)
      .order("generated_at", { ascending: false })
      .limit(limit);

    if (status) query = query.eq("status", status);

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return NextResponse.json({ queue: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
