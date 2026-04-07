export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { seedMockData } from "@/lib/van-client";
import { fetchSupporters } from "@/lib/van-client";
import { scoreAll } from "@/lib/scorer";
import { supabaseAdmin } from "@/lib/supabase";

// POST /api/ingest — seed mock data or trigger VAN sync
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const count = body.count ?? 100;

    const useMock = process.env.USE_MOCK_DATA !== "false";
    if (!useMock) {
      return NextResponse.json({ error: "VAN API sync not yet implemented in this environment" }, { status: 501 });
    }

    const result = await seedMockData(count);
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/ingest/score — score all supporters and write segments back
export async function PUT() {
  try {
    const supporters = await fetchSupporters({ limit: 500 });
    const scored = scoreAll(supporters);

    const updates = scored.map((s) => ({
      id: s.id,
      segment: s.segment,
      recency_score: s.recency_score,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabaseAdmin.from("supporters").upsert(updates, {
      onConflict: "id",
    });

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, scored: updates.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
