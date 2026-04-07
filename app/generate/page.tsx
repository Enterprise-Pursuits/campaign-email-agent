"use client";

import { useEffect, useState } from "react";
import type { CampaignPhase, SupporterSegment } from "@/types";
import { getPhaseLabel, getSegmentLabel } from "@/lib/strategy";

const PHASES: CampaignPhase[] = [
  "pre_launch", "persuasion", "mobilization", "gotv", "post_event"
];

const SEGMENTS: SupporterSegment[] = [
  "strong_supporter", "lean_supporter", "persuadable",
  "high_value_donor", "volunteer_champion", "lapsed_supporter", "low_propensity_voter"
];

export default function GeneratePage() {
  const [phase, setPhase] = useState<CampaignPhase>("pre_launch");
  const [segment, setSegment] = useState<SupporterSegment | "">("");
  const [supporters, setSupporters] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    async function loadConfig() {
      const res = await fetch("/api/campaign").then((r) => r.json());
      if (res.config?.current_phase) setPhase(res.config.current_phase);
    }
    loadConfig();
  }, []);

  async function loadSupporters() {
    setLoading(true);
    const params = new URLSearchParams({ limit: "30" });
    if (segment) params.set("segment", segment);
    const res = await fetch(`/api/supporters?${params}`).then((r) => r.json());
    setSupporters(res.supporters ?? []);
    setLoading(false);
  }

  useEffect(() => { loadSupporters(); }, [segment]);

  async function generate() {
    if (!selected.length) return;
    setGenerating(true);
    setResults([]);
    setStatusMsg("");
    setExpandedIdx(0);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supporter_ids: selected, phase }),
      });
      const data = await res.json();
      if (data.error) { setStatusMsg(`Error: ${data.error}`); return; }
      setResults(data.results ?? []);
      setStatusMsg(
        `Generated ${data.generated} emails · ${
          data.results?.filter((r: any) => r.compliance.passed).length
        } compliance-ready`
      );
    } catch {
      setStatusMsg("Generation failed. Check your API keys.");
    } finally {
      setGenerating(false);
    }
  }

  async function approve(queueId: string, approve: boolean) {
    await fetch("/api/generate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queue_id: queueId, status: approve ? "approved" : "rejected" }),
    });
    setResults((prev) =>
      prev.map((r) =>
        r.queue_id === queueId
          ? { ...r, approved: approve, rejected: !approve }
          : r
      )
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-2">Email Generator</h1>
      <p className="mb-6 text-sm" style={{ color: "#8ba3c7" }}>
        Select supporters, choose campaign phase, and let the engine score → strategize → generate compliant emails.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel: Controls */}
        <div className="space-y-4">
          <div className="card">
            <h2 className="font-semibold text-white mb-4">1. Campaign Phase</h2>
            <div className="space-y-2">
              {PHASES.map((p) => (
                <label
                  key={p}
                  className="flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-colors"
                  style={{
                    background: phase === p ? "#1a3a6e33" : "transparent",
                    border: `1px solid ${phase === p ? "#3b82f6" : "transparent"}`,
                  }}
                >
                  <input
                    type="radio"
                    name="phase"
                    value={p}
                    checked={phase === p}
                    onChange={() => setPhase(p)}
                    className="accent-blue-500"
                  />
                  <span className="text-sm text-white">{getPhaseLabel(p)}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="card">
            <h2 className="font-semibold text-white mb-4">2. Filter Segment</h2>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as SupporterSegment | "")}
              className="w-full rounded-lg px-3 py-2 text-sm"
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

          <div className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-white">3. Select Supporters</h2>
              <button
                className="text-xs"
                style={{ color: "#8ba3c7" }}
                onClick={() => setSelected(supporters.map((s) => s.id))}
              >
                Select All
              </button>
            </div>
            {loading ? (
              <p className="text-xs" style={{ color: "#8ba3c7" }}>Loading...</p>
            ) : (
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {supporters.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 p-2 rounded cursor-pointer"
                    style={{
                      background: selected.includes(s.id) ? "#1a3a6e22" : "transparent",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected.includes(s.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(s.id)
                            ? prev.filter((x) => x !== s.id)
                            : [...prev, s.id]
                        )
                      }
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-white truncate">
                        {s.first_name} {s.last_name}
                      </div>
                      <div className="text-xs truncate" style={{ color: "#8ba3c7" }}>
                        {s.segment ? getSegmentLabel(s.segment) : "—"}
                      </div>
                    </div>
                  </label>
                ))}
                {supporters.length === 0 && (
                  <p className="text-xs" style={{ color: "#8ba3c7" }}>
                    No supporters found. Seed data from the Dashboard.
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            className="btn-primary w-full py-3"
            onClick={generate}
            disabled={generating || selected.length === 0}
          >
            {generating
              ? `Generating ${selected.length} emails...`
              : `Generate ${selected.length || ""} Email${selected.length !== 1 ? "s" : ""}`}
          </button>

          {statusMsg && (
            <div
              className="px-4 py-3 rounded-lg text-sm"
              style={{
                background: statusMsg.includes("Error") ? "#2d0a10" : "#0a2820",
                border: `1px solid ${statusMsg.includes("Error") ? "#7f1d1d" : "#14532d"}`,
                color: statusMsg.includes("Error") ? "#fca5a5" : "#86efac",
              }}
            >
              {statusMsg}
            </div>
          )}
        </div>

        {/* Right Panel: Results */}
        <div className="lg:col-span-2 space-y-4">
          {results.length === 0 && !generating && (
            <div
              className="card flex flex-col items-center justify-center py-16 text-center"
              style={{ border: "1px dashed #1a3a6e" }}
            >
              <div className="text-4xl mb-3">📬</div>
              <p className="text-white font-medium">Ready to generate</p>
              <p className="text-sm mt-1" style={{ color: "#8ba3c7" }}>
                Select supporters and phase, then click Generate.
                <br />
                Claude will score, strategize, write, and validate each email.
              </p>
            </div>
          )}

          {generating && (
            <div className="card flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full animate-bounce"
                    style={{
                      background: "#c41e3a",
                      animationDelay: `${i * 0.15}s`,
                    }}
                  />
                ))}
              </div>
              <p className="text-white font-medium">Generating emails...</p>
              <p className="text-sm mt-1" style={{ color: "#8ba3c7" }}>
                Scoring supporters → selecting strategy → generating copy → compliance check
              </p>
            </div>
          )}

          {results.map((result, idx) => {
            const expanded = expandedIdx === idx;
            const { passed, errors, warnings } = result.compliance;

            return (
              <div key={idx} className="card">
                {/* Email Header */}
                <div
                  className="flex items-start justify-between cursor-pointer"
                  onClick={() => setExpandedIdx(expanded ? null : idx)}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-white">
                        {result.supporter.name}
                      </span>
                      <span
                        className="badge text-xs"
                        style={{ background: "#1a3a6e", color: "#93c5fd" }}
                      >
                        {getSegmentLabel(result.supporter.segment)}
                      </span>
                      <span
                        className="badge text-xs"
                        style={{
                          background: passed ? "#14532d" : "#4c0519",
                          color: passed ? "#86efac" : "#fca5a5",
                        }}
                      >
                        {passed ? "Compliance OK" : `${errors.length} error${errors.length !== 1 ? "s" : ""}`}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium" style={{ color: "#d1ddf5" }}>
                      {result.generated.subject}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "#8ba3c7" }}>
                      Objective: {result.strategy.objective.replace(/_/g, " ")} ·
                      Framing: {result.strategy.framing} ·
                      Urgency: {result.strategy.urgency}
                    </p>
                  </div>
                  <span className="ml-4 text-lg" style={{ color: "#8ba3c7" }}>
                    {expanded ? "▲" : "▼"}
                  </span>
                </div>

                {expanded && (
                  <div className="mt-4 space-y-4">
                    {/* Compliance */}
                    {(errors.length > 0 || warnings.length > 0) && (
                      <div className="rounded-lg p-3 space-y-1">
                        {errors.map((e: string, i: number) => (
                          <div key={i} className="flex gap-2 text-sm">
                            <span style={{ color: "#ef4444" }}>✗</span>
                            <span style={{ color: "#fca5a5" }}>{e}</span>
                          </div>
                        ))}
                        {warnings.map((w: string, i: number) => (
                          <div key={i} className="flex gap-2 text-sm">
                            <span style={{ color: "#f59e0b" }}>⚠</span>
                            <span style={{ color: "#fde68a" }}>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Email Preview */}
                    <div
                      className="rounded-lg p-4"
                      style={{ background: "#0a1e38", border: "1px solid #1a3a6e" }}
                    >
                      <div className="mb-3 pb-3" style={{ borderBottom: "1px solid #1a3a6e" }}>
                        <div className="text-xs mb-1" style={{ color: "#8ba3c7" }}>Subject</div>
                        <div className="font-semibold text-white">{result.generated.subject}</div>
                        <div className="text-xs mt-1" style={{ color: "#8ba3c7" }}>
                          Preview: {result.generated.preview_text}
                        </div>
                      </div>
                      <div
                        className="text-sm whitespace-pre-wrap leading-relaxed"
                        style={{ color: "#d1ddf5" }}
                      >
                        {result.generated.body}
                      </div>
                      {result.generated.cta_text && (
                        <div className="mt-4">
                          <span
                            className="inline-block px-6 py-2.5 rounded-lg font-semibold text-sm text-white"
                            style={{ background: "#c41e3a" }}
                          >
                            {result.generated.cta_text}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Rationale */}
                    <div
                      className="rounded-lg p-3"
                      style={{ background: "#0a1628", border: "1px solid #1a3a6e" }}
                    >
                      <div className="text-xs font-medium mb-1" style={{ color: "#8ba3c7" }}>
                        Strategy Rationale
                      </div>
                      <p className="text-sm" style={{ color: "#93c5fd" }}>
                        {result.generated.rationale}
                      </p>
                    </div>

                    {/* Approve/Reject */}
                    {!result.approved && !result.rejected && (
                      <div className="flex gap-3">
                        <button
                          className="btn-secondary flex-1"
                          onClick={() => approve(result.queue_id, true)}
                          style={{ borderColor: "#22c55e", color: "#22c55e" }}
                        >
                          Approve
                        </button>
                        <button
                          className="btn-secondary flex-1"
                          onClick={() => approve(result.queue_id, false)}
                          style={{ borderColor: "#ef4444", color: "#ef4444" }}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {result.approved && (
                      <div className="text-sm font-medium" style={{ color: "#22c55e" }}>
                        Approved — queued for send
                      </div>
                    )}
                    {result.rejected && (
                      <div className="text-sm font-medium" style={{ color: "#ef4444" }}>
                        Rejected
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
