import type { RunDetail, TraceEvent } from "../lib/types";
import { categoryMeta, fmtDuration } from "../lib/format";

interface Lane {
  key: string;
  label: string;
  start: number;
  end: number | null;
  color: string;
  status?: string;
}

const PHASE_COLORS: Record<string, string> = {
  plan: "#6366f1",
  research: "#0ea5e9",
  synthesis: "#8b5cf6",
  citations: "#14b8a6",
  report: "#22c55e",
};

export function Timeline({ run, events }: { run: RunDetail; events: TraceEvent[] }) {
  const now = run.ended_at && run.started_at ? run.ended_at - run.started_at : run.stats.elapsed_s;
  const total = Math.max(1, now);

  // Phase spans
  const phaseEvents = events.filter((e) => e.type === "phase");
  const phases: Lane[] = phaseEvents.map((e, i) => ({
    key: `phase-${e.detail}`,
    label: e.detail,
    start: e.t,
    end: phaseEvents[i + 1]?.t ?? (run.status === "running" ? null : total),
    color: PHASE_COLORS[e.detail] ?? "#94a3b8",
  }));

  const lanes: Lane[] = [];
  const leadStart = events.find((e) => e.type === "agent_start" && e.agent === "lead");
  if (leadStart) lanes.push({ key: "lead", label: "lead", start: leadStart.t, end: run.status === "running" ? null : total, color: "#4f46e5" });
  for (const s of run.subagents) {
    if (s.started_t == null) continue;
    lanes.push({ key: s.task_id, label: s.task_id, start: s.started_t, end: s.ended_t, color: categoryMeta(s.category).color, status: s.status });
  }
  const cit = events.find((e) => e.type === "agent_start" && e.agent === "citation");
  const citEnd = events.find((e) => e.type === "agent_end" && e.agent === "citation");
  if (cit) lanes.push({ key: "citation", label: "citation", start: cit.t, end: citEnd?.t ?? null, color: "#14b8a6" });

  const ticks = Array.from({ length: 6 }, (_, i) => (total * i) / 5);
  const pos = (t: number) => `${(t / total) * 100}%`;
  const width = (l: Lane) => `${Math.max(0.6, (((l.end ?? total) - l.start) / total) * 100)}%`;

  // Milestones from the trace
  const milestones = events.filter((e) =>
    ["plan", "batch_start", "batch_end", "synthesis_start", "report_ready", "run_end", "error"].includes(e.type),
  );

  return (
    <div className="timeline">
      <div className="tl-axis">
        <div className="tl-label" />
        <div className="tl-track">
          {ticks.map((t) => (
            <span key={t} className="tl-tick" style={{ left: pos(t) }}>
              {fmtDuration(t)}
            </span>
          ))}
        </div>
      </div>
      <div className="tl-row">
        <div className="tl-label">phases</div>
        <div className="tl-track">
          {phases.map((p) => (
            <div key={p.key} className="tl-bar" style={{ left: pos(p.start), width: width(p), background: p.color }} title={p.label}>
              <span>{p.label}</span>
            </div>
          ))}
        </div>
      </div>
      {lanes.map((l) => (
        <div className="tl-row" key={l.key}>
          <div className="tl-label mono" title={l.label}>
            {l.label}
          </div>
          <div className="tl-track">
            <div
              className={`tl-bar ${l.end == null ? "tl-live" : ""}`}
              style={{ left: pos(l.start), width: width(l), background: l.color }}
              title={`${l.label}: ${fmtDuration(l.start)} → ${l.end == null ? "running" : fmtDuration(l.end)}`}
            >
              <span>{l.end != null ? fmtDuration(l.end - l.start) : ""}</span>
            </div>
          </div>
        </div>
      ))}

      <h3 className="tl-h">Milestones</h3>
      <ol className="milestones">
        {milestones.map((m) => (
          <li key={m.seq}>
            <span className="mono muted">{m.t.toFixed(1)}s</span>
            <span className={`ev-type ev-${m.type}`}>{m.type}</span>
            <span className="ms-detail">{m.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
