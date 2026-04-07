export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import type { CampaignConfig } from "@/types";

function envDefaults(current_phase = "pre_launch"): CampaignConfig {
  return {
    campaign_name: process.env.CAMPAIGN_NAME ?? "Smith for Congress",
    candidate_name: process.env.CANDIDATE_NAME ?? "Jane Smith",
    current_phase: current_phase as CampaignConfig["current_phase"],
    election_date: process.env.ELECTION_DATE ?? "2026-11-03",
    paid_for_by: process.env.PAID_FOR_BY ?? "Smith for Congress",
    physical_address: process.env.CAMPAIGN_PHYSICAL_ADDRESS ?? "P.O. Box 1234, Springfield, IL 62701",
    website_url: process.env.CAMPAIGN_WEBSITE ?? "https://smithforcongress.com",
    unsubscribe_url: "{{UNSUBSCRIBE_LINK}}",
    committee_type: (process.env.COMMITTEE_TYPE as "authorized" | "unauthorized") ?? "authorized",
    is_federal_race: process.env.IS_FEDERAL_RACE !== "false",
    state: process.env.CAMPAIGN_STATE ?? "IL",
    fec_committee_id: process.env.FEC_COMMITTEE_ID,
    include_ai_disclosure: process.env.INCLUDE_AI_DISCLOSURE !== "false",
  };
}

export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from("campaign_config")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (error && error.code !== "PGRST116") throw new Error(error.message);

    const config: CampaignConfig = data ?? envDefaults();
    return NextResponse.json({ config });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { current_phase } = body;

    const { data: existing } = await supabaseAdmin
      .from("campaign_config")
      .select("id")
      .limit(1)
      .single();

    const defaults = envDefaults(current_phase);
    let result;

    if (existing?.id) {
      result = await supabaseAdmin
        .from("campaign_config")
        .update({ current_phase, updated_at: new Date().toISOString() })
        .eq("id", existing.id)
        .select()
        .single();
    } else {
      result = await supabaseAdmin
        .from("campaign_config")
        .insert({
          ...defaults,
          current_phase,
        })
        .select()
        .single();
    }

    if (result.error) throw new Error(result.error.message);
    return NextResponse.json({ config: result.data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
