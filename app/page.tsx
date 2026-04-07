"use client";

import { useEffect, useState } from "react";
import type { CampaignPhase, CampaignConfig, SupporterSegment } from "@/types";
import { getPhaseLabel, getSegmentLabel } from "@/lib/strategy";

const PHASES: CampaignPhase[] = [
  "pre_launch", "persuasion", "mobilization", "gotv", "post_event"
];

const PHASE_COLORS: Record<CampaignPhase, string> = {
  pre_launch: "#3b82f6",
  persuasion: "#8b5cf6",
  mobilization: "#f59e0b",
  gotv: "#c41e3a",
  post_event: "#22c55e",
};

const SEGMENT_COLORS: Record<SupporterSegment, string> = {
  strong_supporter: "#22c55e",
  lean_supporter: "#86efac",
  persuadable: "#f59e0b",
  high_value_donor: "#d4a843",
  volunteer_champion: "#3b82f6",
  lapsed_supporter: "#ef4444",
  low_propensity_voter: "#8b5cf6",
};

interface SegmentCount {
  segment: SupporterSegment;
  count: number;
}

export default function Dashboard() {
  const [config, setConfig] = useState<CampaignConfig | null>(null);
  const [segmentCounts, setSegmentCounts] = useState<SegmentCount[]>([]);
  const [totalSupporters, setTotalSupporters] = useState(0);
  const [recentQueue, setRecentQueue] = useState<any[]>([]);
  const [seeding, setSeeding] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [seedMsg, setSeedMsg] = useState("");
  const [phaseUpdating, setPhaseUpdating] = useState(false);

  async function loadData() {
    const [cfgRes, supRes, queueRes] = await Promise.all([
      fetch("/api/campaign").then((r) => r.json()),
      fetch("/api/supporters?limit=500").then((r) => r.json()),
      fetch("/api/generate?limit=5").then((r) => r.json()),
    ]);

    if (cfgRes.config) setConfig(cfgRes.config);
    if (supRes.supporters) {
      const supporters = supRes.supporters;
      setTotalSupporters(supRes.total ?? supporters.length);

      const counts: Record<string, number> = {};
      for (const s of supporters) {
        if (s.segment) counts[s.segment] = (counts[s.segment] ?? 0) + 1;
      }
      const sorted = Object.entries(counts)
        .map(([segment, count]) => ({ segment: segment as SupporterSegment, count }))
        .sort((a, b) => b.count - a.count);
      setSegmentCounts(sorted);
    }
    if (queueRes.queue) setRecentQueue(queueRes.queue);
  }

  useEffect(() => { loadData(); }, []);

  async function handleSeed() {
    setSeeding(true);
    setSeedMsg("");
    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: 100 }),
      });
      const data = await res.json();
      if (data.error) { setSeedMsg(`Error: ${data.error}`); return; }
      setSeedMsg(`Seeded ${data.inserted} mock supporters.`);

      // Auto-score after seed
      setScoring(true);
      await fetch("/api/ingest", { method: "PUT" });
      setScoring(false);
      await loadData();
    } catch (e) {
      setSeedMsg("Seed failed.");
    } finally {
      setSeeding(false);
    }
  }

  async function handlePhaseChange(phase: CampaignPhase) {
    setPhaseUpdating(true);
    await fetch("/api/campaign", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current_phase: phase }),
    });
    await loadData();
    setPhaseUpdating(false);
  }

  const currentPhase = config?.current_phase ?? "pre_launch";

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {config?.campaign_name ?? "Campaign Dashboard"}
          </h1>
          <p className="mt-1" style={{ color: "#8ba3c7" }}>
            Candidate: {config?.candidate_name} · Election:{" "}
            {config?.election_date
              ? new Date(config.election_date).toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                })
              : "—"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            className="btn-secondary text-sm"
            onClick={handleSeed}
            disabled={seeding || scoring}
          >
            {seeding ? "Seeding..." : scoring ? "Scoring..." : "Seed Mock Data"}
          </button>
          <a href="/generate" className="btn-primary text-sm">
            Generate Emails
          </a>
        </div>
      </div>

      {seedMsg && (
        <div
          className="mb-6 px-4 py-3 rounded-lg text-sm"
          style={{ background: "#0a2840", border: "1px solid #1a5a7e", color: "#7dd3fc" }}
        >
          {seedMsg}
        </div>
      )}

      {/* Campaign Phase Selector */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-white">Campaign Phase</h2>
          {phaseUpdating && (
            <span className="text-xs" style={{ color: "#8ba3c7" }}>Updating...</span>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {PHASES.map((phase) => {
            const active = phase === currentPhase;
            return (
              <button
                key={phase}
                onClick={() => handlePhaseChange(phase)}
                className="phase-indicator transition-all"
                style={{
                  background: active ? PHASE_COLORS[phase] + "33" : "transparent",
                  border: `2px solid ${active ? PHASE_COLORS[phase] : "#1a3a6e"}`,
                  color: active ? PHASE_COLORS[phase] : "#8ba3c7",
                  cursor: "pointer",
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ background: active ? PHASE_COLORS[phase] : "#1a3a6e" }}
                />
                {getPhaseLabel(phase)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs" style={{ color: "#8ba3c7" }}>
          {currentPhase === "pre_launch" && "Build identity and list growth. Narrative, values, introduction."}
          {currentPhase === "persuasion" && "Move undecideds. Issue contrast, credibility, local relevance."}
          {currentPhase === "mobilization" && "Convert supporters into volunteers and donors. Urgency, social proof."}
          {currentPhase === "gotv" && "Get Out The Vote. Logistics, deadline reminders, social pressure."}
          {currentPhase === "post_event" && "Retain and re-activate. Thanks, accountability, next steps."}
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Addressable", value: totalSupporters, color: "#3b82f6" },
          {
            label: "Compliance-Ready",
            value: recentQueue.filter((q) => q.compliance_passed).length,
            color: "#22c55e",
          },
          {
            label: "Pending Review",
            value: recentQueue.filter((q) => q.status === "pending").length,
            color: "#f59e0b",
          },
          {
            label: "Segments Active",
            value: segmentCounts.length,
            color: "#8b5cf6",
          },
        ].map((stat) => (
          <div key={stat.label} className="card text-center">
            <div className="text-2xl font-bold" style={{ color: stat.color }}>
              {stat.value}
            </div>
            <div className="text-xs mt-1" style={{ color: "#8ba3c7" }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Segment Breakdown */}
        <div className="card">
          <h2 className="font-semibold text-white mb-4">Supporter Segments</h2>
          {segmentCounts.length === 0 ? (
            <p className="text-sm" style={{ color: "#8ba3c7" }}>
              No supporters yet — click "Seed Mock Data" to populate.
            </p>
          ) : (
            <div className="space-y-3">
              {segmentCounts.map(({ segment, count }) => {
                const pct = totalSupporters > 0 ? (count / totalSupporters) * 100 : 0;
                const color = SEGMENT_COLORS[segment] ?? "#8ba3c7";
                return (
                  <div key={segment}>
                    <div className="flex justify-between text-sm mb-1">
                      <span style={{ color: "#d1ddf5" }}>{getSegmentLabel(segment)}</span>
                      <span style={{ color: "#8ba3c7" }}>{count}</span>
                    </div>
                    <div
                      className="h-2 rounded-full overflow-hidden"
                      style={{ background: "#1a3a6e" }}
                    >
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{ width: `${pct}%`, background: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Queue */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-white">Recent Email Queue</h2>
            <a href="/queue" className="text-xs" style={{ color: "#8ba3c7" }}>
              View all →
            </a>
          </div>
          {recentQueue.length === 0 ? (
            <p className="text-sm" style={{ color: "#8ba3c7" }}>
              No emails generated yet. Go to Generate to create your first batch.
            </p>
          ) : (
            <div className="space-y-3">
              {recentQueue.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg"
                  style={{ background: "#0a1e38", border: "1px solid #1a3a6e" }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {item.subject}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "#8ba3c7" }}>
                        {item.supporters?.first_name} {item.supporters?.last_name} ·{" "}
                        {item.objective?.replace(/_/g, " ")}
                      </p>
                    </div>
                    <span
                      className="badge flex-shrink-0"
                      style={{
                        background:
                          item.status === "approved"
                            ? "#14532d"
                            : item.status === "rejected"
                            ? "#4c0519"
                            : "#1e3a5f",
                        color:
                          item.status === "approved"
                            ? "#86efac"
                            : item.status === "rejected"
                            ? "#fca5a5"
                            : "#93c5fd",
                      }}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
