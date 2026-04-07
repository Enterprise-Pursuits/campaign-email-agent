"use client";

import { useEffect, useState } from "react";
import { getSegmentLabel, getObjectiveLabel } from "@/lib/strategy";
import type { SupporterSegment, EmailObjective } from "@/types";

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  pending:  { bg: "#1e3a5f", color: "#93c5fd" },
  approved: { bg: "#14532d", color: "#86efac" },
  rejected: { bg: "#4c0519", color: "#fca5a5" },
  sent:     { bg: "#1e3a5f", color: "#a5b4fc" },
};

export default function QueuePage() {
  const [queue, setQueue] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [sendMsg, setSendMsg] = useState("");

  async function load() {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/generate?${params}`).then((r) => r.json());
    setQueue(res.queue ?? []);
    setLoading(false);
  }

  useEffect(() => { load(); }, [statusFilter]);

  async function sendEmail(id: string) {
    setSending(id);
    setSendMsg("");
    try {
      const res = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queue_ids: [id] }),
      });
      const data = await res.json();
      if (data.error) { setSendMsg(`Error: ${data.error}`); return; }
      const result = data.results?.[0];
      if (result?.sent) {
        setSendMsg(`Sent. Resend ID: ${result.resend_id}`);
        await load();
      } else {
        setSendMsg(`Not sent: ${result?.reason ?? result?.error ?? "Unknown"}`);
      }
    } catch {
      setSendMsg("Send failed. Check RESEND_API_KEY in your environment.");
    } finally {
      setSending(null);
    }
  }

  async function updateStatus(id: string, status: "approved" | "rejected") {
    await fetch("/api/generate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queue_id: id, status }),
    });
    setQueue((prev) =>
      prev.map((item) => item.id === id ? { ...item, status } : item)
    );
  }

  const counts = queue.reduce((acc: Record<string, number>, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-2">Email Queue</h1>
      <p className="mb-6 text-sm" style={{ color: "#8ba3c7" }}>
        Review generated emails before they go to your email platform. Approve or reject each one.
      </p>

      {/* Status tabs */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {["", "pending", "approved", "rejected"].map((s) => {
          const label = s === "" ? "All" : s.charAt(0).toUpperCase() + s.slice(1);
          const count = s === "" ? queue.length : (counts[s] ?? 0);
          return (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-all"
              style={{
                background: statusFilter === s ? "#1a3a6e" : "#0a1628",
                border: `1px solid ${statusFilter === s ? "#3b82f6" : "#1a3a6e"}`,
                color: statusFilter === s ? "#93c5fd" : "#8ba3c7",
              }}
            >
              {label}
              {count > 0 && (
                <span
                  className="ml-2 px-1.5 py-0.5 rounded-full text-xs"
                  style={{ background: "#1a3a6e", color: "#93c5fd" }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {sendMsg && (
        <div
          className="mb-4 px-4 py-3 rounded-lg text-sm"
          style={{
            background: sendMsg.includes("Error") || sendMsg.includes("failed") ? "#2d0a10" : "#0a2820",
            border: `1px solid ${sendMsg.includes("Error") || sendMsg.includes("failed") ? "#7f1d1d" : "#14532d"}`,
            color: sendMsg.includes("Error") || sendMsg.includes("failed") ? "#fca5a5" : "#86efac",
          }}
        >
          {sendMsg}
        </div>
      )}

      {loading ? (
        <div className="card text-center py-16" style={{ color: "#8ba3c7" }}>
          Loading queue...
        </div>
      ) : queue.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-white mb-2">No emails in queue</p>
          <p className="text-sm" style={{ color: "#8ba3c7" }}>
            Generate emails from the{" "}
            <a href="/generate" style={{ color: "#93c5fd" }}>
              Generate
            </a>{" "}
            page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {queue.map((item) => {
            const statusStyle = STATUS_COLORS[item.status] ?? STATUS_COLORS.pending;
            const expanded = expandedId === item.id;
            const complianceErrors = (item.compliance_notes ?? []).filter((n: string) =>
              n.startsWith("ERROR:")
            );

            return (
              <div key={item.id} className="card">
                <div
                  className="flex items-start justify-between cursor-pointer gap-4"
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-semibold text-white">
                        {item.supporters?.first_name} {item.supporters?.last_name}
                      </span>
                      <span
                        className="badge"
                        style={{ background: "#1a3a6e", color: "#93c5fd" }}
                      >
                        {item.supporters?.segment
                          ? getSegmentLabel(item.supporters.segment as SupporterSegment)
                          : item.segment?.replace(/_/g, " ")}
                      </span>
                      <span className="badge" style={statusStyle}>
                        {item.status}
                      </span>
                      {!item.compliance_passed && (
                        <span className="badge" style={{ background: "#4c0519", color: "#fca5a5" }}>
                          Compliance Failed
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium" style={{ color: "#d1ddf5" }}>
                      {item.subject}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "#8ba3c7" }}>
                      {getObjectiveLabel(item.objective as EmailObjective)} ·{" "}
                      {item.campaign_phase?.replace(/_/g, " ")} ·{" "}
                      {new Date(item.generated_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {item.status === "pending" && (
                      <>
                        <button
                          className="btn-secondary text-xs px-3 py-1.5"
                          style={{ borderColor: "#22c55e", color: "#22c55e" }}
                          onClick={(e) => { e.stopPropagation(); updateStatus(item.id, "approved"); }}
                        >
                          Approve
                        </button>
                        <button
                          className="btn-secondary text-xs px-3 py-1.5"
                          style={{ borderColor: "#ef4444", color: "#ef4444" }}
                          onClick={(e) => { e.stopPropagation(); updateStatus(item.id, "rejected"); }}
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {item.status === "approved" && item.compliance_passed && (
                      <button
                        className="btn-primary text-xs px-3 py-1.5"
                        disabled={sending === item.id}
                        onClick={(e) => { e.stopPropagation(); sendEmail(item.id); }}
                      >
                        {sending === item.id ? "Sending..." : "Send"}
                      </button>
                    )}
                    <span className="text-lg" style={{ color: "#8ba3c7" }}>
                      {expanded ? "▲" : "▼"}
                    </span>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-4 space-y-3">
                    {complianceErrors.length > 0 && (
                      <div
                        className="rounded-lg p-3 space-y-1"
                        style={{ background: "#2d0a10", border: "1px solid #7f1d1d" }}
                      >
                        {complianceErrors.map((e: string, i: number) => (
                          <p key={i} className="text-sm" style={{ color: "#fca5a5" }}>
                            {e.replace("ERROR: ", "✗ ")}
                          </p>
                        ))}
                      </div>
                    )}

                    <div
                      className="rounded-lg p-4"
                      style={{ background: "#0a1e38", border: "1px solid #1a3a6e" }}
                    >
                      <p className="text-xs mb-2 font-medium" style={{ color: "#8ba3c7" }}>
                        Preview: {item.preview_text}
                      </p>
                      <div
                        className="text-sm whitespace-pre-wrap leading-relaxed"
                        style={{ color: "#d1ddf5" }}
                      >
                        {item.body}
                      </div>
                      {item.cta_text && (
                        <div className="mt-3">
                          <span
                            className="inline-block px-5 py-2 rounded-lg font-semibold text-sm text-white"
                            style={{ background: "#c41e3a" }}
                          >
                            {item.cta_text}
                          </span>
                        </div>
                      )}
                    </div>

                    {item.rationale && (
                      <p className="text-xs" style={{ color: "#8ba3c7" }}>
                        <span className="font-medium" style={{ color: "#93c5fd" }}>Rationale:</span>{" "}
                        {item.rationale}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
