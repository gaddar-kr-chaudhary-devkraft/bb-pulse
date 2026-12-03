import type { CSSProperties } from "react";
import type { RunDetail, TraceEvent } from "../lib/types";
import { categoryMeta, fmtDuration } from "../lib/format";

interface Lane {
  key: string;
  label: string;
  sub?: string;
  start: number;
  end: number | null;
  color: string;
}

const PHASE_COLORS: Record<string, string> = {
  plan: "#6366f1",
  research: "#0ea5e9",
  synthesis: "#8b5cf6",
  citations: "#14b8a6",
  report: "#10b981",
};

const MILESTONES = ["plan", "batch_start", "batch_end", "synthesis_start", "report_ready", "run_end", "error", "evaluation"];

export function Timeline({ run, events }: { run: RunDetail; events: TraceEvent[] }) {
  const live = run.status === "running";
  const total = Math.max(1, run.ended_at && run.started_at ? run.ended_at - run.started_at : live && run.started_at ? Date.now() / 1000 - run.started_at : run.stats.elapsed_s);

  const phaseEvents = events.filter((e) => e.type === "phase");
  const phases: Lane[] = phaseEvents.map((e, i) => ({
    key: `phase-${e.seq}`,
    label: e.detail,
    start: e.t,
    end: phaseEvents[i + 1]?.t ?? (live ? null : total),
    color: PHASE_COLORS[e.detail] ?? "#94a3b8",
  }));

  const lanes: Lane[] = [];
  const leadStart = events.find((e) => e.type === "agent_start" && e.agent === "lead");
  if (leadStart) lanes.push({ key: "lead", label: "lead", sub: run.lead_model, start: leadStart.t, end: live ? null : total, color: "#6366f1" });
  for (const s of run.subagents) {
    if (s.started_t == null) continue;
    lanes.push({ key: s.task_id, label: s.task_id, sub: `batch ${s.batch}`, start: s.started_t, end: s.ended_t, color: categoryMeta(s.category).color });
  }
  const cit = events.find((e) => e.type === "agent_start" && e.agent === "citation");
  const citEnd = events.find((e) => e.type === "agent_end" && e.agent === "citation");
  if (cit) lanes.push({ key: "citation", label: "citation", sub: "CitationAgent", start: cit.t, end: citEnd?.t ?? null, color: "#14b8a6" });

  const ticks = Array.from({ length: 6 }, (_, i) => (total * i) / 5);
  const pos = (t: number) => `${Math.min(100, (t / total) * 100)}%`;
  const width = (l: Lane) => `${Math.max(0.8, Math.min(100 - (l.start / total) * 100, (((l.end ?? total) - l.start) / total) * 100))}%`;
  const milestones = events.filter((e) => MILESTONES.includes(e.type));

  return (
    <div className="timeline-wrap">
      <div className="card gantt">
        <div className="gantt-row gantt-axis">
          <div className="gantt-label" />
          <div className="gantt-track">
            {ticks.map((t, i) => (
              <span key={i} className="gantt-tick" style={{ left: pos(t) }}>
                {fmtDuration(t)}
              </span>
            ))}
          </div>
        </div>

        <div className="gantt-row">
          <div className="gantt-label">
            <b>Phases</b>
          </div>
          <div className="gantt-track grid">
            {phases.map((p) => (
              <div key={p.key} className={`gantt-bar ${p.end == null ? "live" : ""}`} style={{ left: pos(p.start), width: width(p), "--c": p.color } as CSSProperties} title={p.label}>
                <span>{p.label}</span>
              </div>
            ))}
          </div>
        </div>

        {lanes.map((l) => (
          <div className="gantt-row" key={l.key}>
            <div className="gantt-label" title={l.label}>
              <span className="lane-dot" style={{ background: l.color }} />
              <div>
                <div className="lane-name mono">{l.label}</div>
                {l.sub && <div className="lane-sub">{l.sub}</div>}
              </div>
            </div>
            <div className="gantt-track grid">
              <div
                className={`gantt-bar ${l.end == null ? "live" : ""}`}
                style={{ left: pos(l.start), width: width(l), "--c": l.color } as CSSProperties}
                title={`${l.label}: ${fmtDuration(l.start)} → ${l.end == null ? "running" : fmtDuration(l.end)}`}
              >
                <span>{l.end != null ? fmtDuration(l.end - l.start) : "running"}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card milestones">
        <div className="section-title">Milestones</div>
        <ol>
          {milestones.map((m) => (
            <li key={m.seq}>
              <span className="ms-time mono">{m.t.toFixed(1)}s</span>
              <span className="ms-dot" />
              <div>
                <div className="ms-type">{m.type.replace(/_/g, " ")}</div>
                <div className="ms-detail">{m.detail}</div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
