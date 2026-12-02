import type { Phase, RunDetail } from "../lib/types";
import { fmtDuration, fmtTokens } from "../lib/format";
import { CheckCircle } from "./Icons";

const STATUS_LABEL: Record<string, string> = {
  queued: "Queued",
  running: "Running",
  complete: "Complete",
  failed: "Failed",
  interrupted: "Interrupted",
};

export function RunHeader({ run, onCancel }: { run: RunDetail; onCancel: () => void }) {
  return (
    <div className="run-header">
      <div className="run-title-row">
        <h1 className="run-title">{run.query}</h1>
        <div className="run-status-wrap">
          <span className={`status-pill status-${run.status}`}>
            <span className={`dot dot-${run.status}`} />
            {STATUS_LABEL[run.status]}
          </span>
          {run.status === "running" && (
            <button className="ghost-btn" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </div>
      <div className="chips">
        <Chip k="type" v={run.query_type ?? "…"} />
        <Chip k="effort" v={run.effort} />
        <Chip k="lead" v={run.lead_model} />
        <Chip k="workers" v={run.worker_model} />
        <Chip k="search" v={run.search_provider} />
        <span className="chip mono">{run.id}</span>
      </div>
      {run.error && <div className="run-error">{run.error}</div>}
    </div>
  );
}

function Chip({ k, v }: { k: string; v: string }) {
  return (
    <span className="chip">
      <span className="chip-k">{k}</span> <b>{v}</b>
    </span>
  );
}

const STEPS: { key: Phase; label: string }[] = [
  { key: "plan", label: "Plan" },
  { key: "research", label: "Research" },
  { key: "synthesis", label: "Synthesis" },
  { key: "citations", label: "Citations" },
  { key: "report", label: "Report" },
];
const ORDER: Phase[] = ["plan", "research", "synthesis", "citations", "report", "done"];

export function Stepper({ run }: { run: RunDetail }) {
  const cur = ORDER.indexOf(run.phase);
  const finished = run.status === "complete";
  return (
    <div className="stepper">
      {STEPS.map((s, i) => {
        const state = finished || i < cur ? "done" : i === cur ? (run.status === "running" ? "active" : "stopped") : "todo";
        return (
          <div className="step-wrap" key={s.key}>
            <div className={`step step-${state}`}>
              {state === "done" ? <CheckCircle /> : <span className="step-circle">{state === "active" && <span className="spinner" />}</span>}
              <span>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <div className={`step-line ${finished || i < cur ? "done" : ""}`} />}
          </div>
        );
      })}
    </div>
  );
}

export function StatCards({ run }: { run: RunDetail }) {
  const s = run.stats;
  const live = run.status === "running" && run.started_at ? Date.now() / 1000 - run.started_at : s.elapsed_s;
  const cards = [
    { label: "Subagents", value: <>{s.subagents_done}<span className="stat-of"> / {s.subagents_total}</span></>, sub: `${s.batches} batch${s.batches === 1 ? "" : "es"}` },
    { label: "Tool calls", value: s.tool_calls, sub: `${s.errors_recovered} error${s.errors_recovered === 1 ? "" : "s"} recovered` },
    { label: "Sources", value: s.sources, sub: `${s.sources_read} read in full` },
    { label: "Tokens", value: fmtTokens(s.tokens_total), sub: `${fmtTokens(s.tokens_in)} in · ${fmtTokens(s.tokens_out)} out` },
    { label: "Elapsed", value: fmtDuration(live), sub: `${s.llm_calls} LLM calls` },
    { label: "Citations", value: s.citations, sub: `${s.cited_sources} sources · ${s.coverage_pct}% coverage` },
  ];
  return (
    <div className="stat-grid">
      {cards.map((c) => (
        <div className="stat-card" key={c.label}>
          <div className="stat-label">{c.label}</div>
          <div className="stat-value">{c.value}</div>
          <div className="stat-sub">{c.sub}</div>
        </div>
      ))}
    </div>
  );
}
