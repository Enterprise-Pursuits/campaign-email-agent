"use client";

import { useEffect, useState } from "react";
import type { SupporterSegment, CampaignPhase } from "@/types";
import { getSegmentLabel, getPhaseLabel } from "@/lib/strategy";

const SEGMENTS: SupporterSegment[] = [
  "strong_supporter", "lean_supporter", "persuadable",
  "high_value_donor", "volunteer_champion", "lapsed_supporter", "low_propensity_voter"
];

const PHASES: CampaignPhase[] = [
  "pre_launch", "persuasion", "mobilization", "gotv", "post_event"
];

const SUPPORT_COLORS: Record<number, string> = {
  1: "#22c55e",
  2: "#86efac",
  3: "#f59e0b",
  4: "#ef4444",
  5: "#991b1b",
};

export default function SupportersPage() {
  const [supporters, setSupporters] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [segment, setSegment] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<CampaignPhase>("pre_launch");
  const [generating, setGenerating] = useState(false);
  const [genMsg, setGenMsg] = useState("");
  const [page, setPage] = useState(0);
  const limit = 20;

  async function loadSupporters() {
    setLoading(true);
    const params = new URLSearchParams({ limit: String(limit), offset: String(page * limit) });
    if (segment) params.set("segment", segment);
    const res = await fetch(`/api/supporters?${params}`).then((r) => r.json());
    setSupporters(res.supporters ?? []);
    setTotal(res.total ?? 0);
    setLoading(false);
  }

  useEffect(() => { loadSupporters(); }, [segment, page]);

  function toggleSelect(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAll() {
    setSelected(supporters.map((s) => s.id));
  }

  async function handleGenerate() {
    if (!selected.length) return;
    setGenerating(true);
    setGenMsg("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supporter_ids: selected, phase }),
      });
      const data = await res.json();
      if (data.error) { setGenMsg(`Error: ${data.error}`); return; }
      setGenMsg(
        `Generated ${data.generated} emails. ${data.results?.filter((r: any) => r.compliance.passed).length} passed compliance. View in Queue.`
      );
      setSelected([]);
    } catch {
      setGenMsg("Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Supporters</h1>
          <p className="mt-1 text-sm" style={{ color: "#8ba3c7" }}>
            {total} addressable contacts (opted-in, support score ≤ 3)
          </p>
        </div>
      </div>

      {/* Filters + Action Bar */}
      <div className="card mb-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs mb-1" style={{ color: "#8ba3c7" }}>
              Filter by Segment
            </label>
            <select
              value={segment}
              onChange={(e) => { setSegment(e.target.value); setPage(0); }}
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                background: "#0f2040",
                border: "1px solid #1a3a6e",
                color: "#e8edf5",
              }}
            >
              <option value="">All Segments</option>
              {SEGMENTS.map((s) => (
                <option key={s} value={s}>{getSegmentLabel(s)}</option>
              ))}
            </select>
          </div>

          {selected.length > 0 && (
            <>
              <div>
                <label className="block text-xs mb-1" style={{ color: "#8ba3c7" }}>
                  Campaign Phase
                </label>
                <select
                  value={phase}
                  onChange={(e) => setPhase(e.target.value as CampaignPhase)}
                  className="rounded-lg px-3 py-2 text-sm"
                  style={{
                    background: "#0f2040",
                    border: "1px solid #1a3a6e",
                    color: "#e8edf5",
                  }}
                >
                  {PHASES.map((p) => (
                    <option key={p} value={p}>{getPhaseLabel(p)}</option>
                  ))}
                </select>
              </div>
              <button
                className="btn-primary"
                onClick={handleGenerate}
                disabled={generating}
              >
                {generating
                  ? "Generating..."
                  : `Generate Emails (${selected.length})`}
              </button>
              <button
                className="btn-secondary"
                onClick={() => setSelected([])}
              >
                Clear
              </button>
            </>
          )}
          {selected.length === 0 && supporters.length > 0 && (
            <button className="btn-secondary" onClick={selectAll}>
              Select All on Page
            </button>
          )}
        </div>
        {genMsg && (
          <div
            className="mt-4 px-4 py-3 rounded-lg text-sm"
            style={{
              background: genMsg.includes("Error") ? "#2d0a10" : "#0a2820",
              border: `1px solid ${genMsg.includes("Error") ? "#7f1d1d" : "#14532d"}`,
              color: genMsg.includes("Error") ? "#fca5a5" : "#86efac",
            }}
          >
            {genMsg}{" "}
            {!genMsg.includes("Error") && (
              <a href="/queue" style={{ color: "#34d399", textDecoration: "underline" }}>
                View Queue →
              </a>
            )}
          </div>
        )}
      </div>

      {/* Supporters Table */}
      <div className="card overflow-x-auto">
        {loading ? (
          <p className="text-center py-8" style={{ color: "#8ba3c7" }}>Loading...</p>
        ) : supporters.length === 0 ? (
          <p className="text-center py-8" style={{ color: "#8ba3c7" }}>
            No supporters found. Seed mock data from the Dashboard.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid #1a3a6e" }}>
                <th className="pb-3 text-left w-8">
                  <input
                    type="checkbox"
                    checked={selected.length === supporters.length && supporters.length > 0}
                    onChange={selected.length === supporters.length ? () => setSelected([]) : selectAll}
                    className="rounded"
                  />
                </th>
                {["Name", "District", "Score", "Segment", "Issues", "Last Action", "Recency"].map((h) => (
                  <th key={h} className="pb-3 text-left font-medium" style={{ color: "#8ba3c7" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "#0f2040" }}>
              {supporters.map((s) => (
                <tr
                  key={s.id}
                  className="cursor-pointer transition-colors"
                  style={{
                    background: selected.includes(s.id) ? "#0a2040" : "transparent",
                  }}
                  onClick={() => toggleSelect(s.id)}
                >
                  <td className="py-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(s.id)}
                      onChange={() => toggleSelect(s.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </td>
                  <td className="py-3">
                    <div className="font-medium text-white">
                      {s.first_name} {s.last_name}
                    </div>
                    <div className="text-xs" style={{ color: "#8ba3c7" }}>{s.email}</div>
                  </td>
                  <td className="py-3 text-xs" style={{ color: "#8ba3c7" }}>
                    {s.city}, {s.state}
                    <div>{s.district}</div>
                  </td>
                  <td className="py-3">
                    <span
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold"
                      style={{
                        background: (SUPPORT_COLORS[s.support_score] ?? "#8b5cf6") + "22",
                        color: SUPPORT_COLORS[s.support_score] ?? "#8b5cf6",
                      }}
                    >
                      {s.support_score}
                    </span>
                  </td>
                  <td className="py-3">
                    <span
                      className="badge"
                      style={{ background: "#1a3a6e", color: "#93c5fd" }}
                    >
                      {s.segment ? getSegmentLabel(s.segment) : "—"}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap gap-1">
                      {(s.issue_tags ?? []).slice(0, 2).map((tag: string) => (
                        <span
                          key={tag}
                          className="badge"
                          style={{ background: "#1e2a4a", color: "#a5b4fc", fontSize: "0.65rem" }}
                        >
                          {tag.replace(/_/g, " ")}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 text-xs" style={{ color: "#8ba3c7" }}>
                    {s.last_action_type?.replace(/_/g, " ") ?? "None"}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-1.5 w-16 rounded-full overflow-hidden"
                        style={{ background: "#1a3a6e" }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${s.recency_score ?? 0}%`,
                            background:
                              (s.recency_score ?? 0) >= 60
                                ? "#22c55e"
                                : (s.recency_score ?? 0) >= 30
                                ? "#f59e0b"
                                : "#ef4444",
                          }}
                        />
                      </div>
                      <span className="text-xs" style={{ color: "#8ba3c7" }}>
                        {s.recency_score ?? 0}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {total > limit && (
          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs" style={{ color: "#8ba3c7" }}>
              {page * limit + 1}–{Math.min((page + 1) * limit, total)} of {total}
            </span>
            <div className="flex gap-2">
              <button
                className="btn-secondary text-xs px-3 py-1.5"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
              >
                Previous
              </button>
              <button
                className="btn-secondary text-xs px-3 py-1.5"
                onClick={() => setPage((p) => p + 1)}
                disabled={(page + 1) * limit >= total}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
