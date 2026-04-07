/**
 * Pluggable VAN data layer.
 * Set USE_MOCK_DATA=true in .env to use generated mock data.
 * When a real VAN API key is available, flip USE_MOCK_DATA=false.
 */

import type { RawSupporter } from "@/types";
import { supabaseAdmin } from "./supabase";
import { generateMockSupporters } from "./mock-data";

export interface SupporterQuery {
  limit?: number;
  offset?: number;
  segment?: string;
  district?: string;
  support_score_max?: number; // only pull scores ≤ this (e.g., 3 = supporters + persuadables)
}

async function fetchFromSupabase(params: SupporterQuery): Promise<RawSupporter[]> {
  let query = supabaseAdmin
    .from("supporters")
    .select("*")
    .eq("opted_in", true);

  if (params.support_score_max) {
    query = query.lte("support_score", params.support_score_max);
  }
  if (params.segment) {
    query = query.eq("segment", params.segment);
  }
  if (params.district) {
    query = query.eq("district", params.district);
  }
  if (params.limit) {
    query = query.limit(params.limit);
  }
  if (params.offset) {
    query = query.range(params.offset, (params.offset ?? 0) + (params.limit ?? 50) - 1);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Supabase fetch error: ${error.message}`);
  return (data ?? []) as RawSupporter[];
}

async function fetchFromVanApi(_params: SupporterQuery): Promise<RawSupporter[]> {
  // Real VAN API integration
  // NGP VAN REST API: https://api.securevan.com/v4/
  // Replace this stub with actual VAN API calls when key is available.
  const apiKey = process.env.VAN_API_KEY;
  const appName = process.env.VAN_APP_NAME ?? "campaign-email-agent";

  if (!apiKey) throw new Error("VAN_API_KEY not set");

  const credentials = Buffer.from(`${appName}|${apiKey}:mode1`).toString("base64");
  const res = await fetch("https://api.securevan.com/v4/people", {
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) throw new Error(`VAN API error: ${res.status} ${res.statusText}`);
  const data = await res.json();

  // Map VAN response shape to our RawSupporter type
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.items ?? []).map((item: any) => ({
    id: item.vanId,
    van_id: `VAN-${item.vanId}`,
    first_name: item.firstName,
    last_name: item.lastName,
    email: item.emails?.[0]?.email ?? "",
    district: item.districtFieldValues?.[0]?.districtField?.name ?? "Unknown",
    city: item.primaryContact?.addresses?.[0]?.city ?? "",
    state: item.primaryContact?.addresses?.[0]?.stateOrProvince ?? "US",
    support_score: item.customFields?.supportScore ?? 3,
    turnout_score: item.scores?.find((s: { name: string }) => s.name === "Turnout")?.score ?? 50,
    donation_likelihood: 50,
    volunteer_propensity: 50,
    issue_tags: [],
    total_donated: 0,
    volunteer_hours: 0,
    last_contact_date: item.lastModifiedDate ?? null,
    last_action_type: null,
    events_attended: 0,
    opted_in: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }));
}

export async function fetchSupporters(params: SupporterQuery = {}): Promise<RawSupporter[]> {
  const useMock = process.env.USE_MOCK_DATA !== "false";

  if (useMock) {
    // In mock mode, always pull from Supabase where mock data was seeded
    return fetchFromSupabase({ support_score_max: 3, ...params });
  }

  return fetchFromVanApi(params);
}

export async function seedMockData(count = 100): Promise<{ inserted: number }> {
  const mockData = generateMockSupporters(count);

  const { error } = await supabaseAdmin
    .from("supporters")
    .upsert(mockData, { onConflict: "van_id" });

  if (error) throw new Error(`Seed error: ${error.message}`);
  return { inserted: mockData.length };
}
