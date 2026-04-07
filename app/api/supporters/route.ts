export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const segment = searchParams.get("segment");
    const district = searchParams.get("district");
    const limit = parseInt(searchParams.get("limit") ?? "50");
    const offset = parseInt(searchParams.get("offset") ?? "0");

    let query = supabaseAdmin
      .from("supporters")
      .select("*", { count: "exact" })
      .eq("opted_in", true)
      .lte("support_score", 3) // only addressable universe
      .order("recency_score", { ascending: false })
      .range(offset, offset + limit - 1);

    if (segment) query = query.eq("segment", segment);
    if (district) query = query.eq("district", district);

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);

    return NextResponse.json({ supporters: data ?? [], total: count ?? 0 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
