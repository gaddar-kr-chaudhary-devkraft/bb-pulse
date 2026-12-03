import type { CSSProperties, ReactNode } from "react";
import type { Phase, RunDetail } from "../lib/types";
import { fmtDuration, fmtTokens, relTime } from "../lib/format";
import { Icon } from "./Icons";

const STATUS_LABEL: Record<string, string> = {
  queued: "Queued",
  running: "Running",
  complete: "Complete",
  failed: "Failed",
  interrupted: "Interrupted",
};

interface HeaderProps {
  run: RunDetail;
  onCancel: () => void;
  onDelete: () => void;
  onCopyLink: () => void;
}

export function RunHeader({ run, onCancel, onDelete, onCopyLink }: HeaderProps) {
  const active = run.status === "running" || run.status === "queued";
  return (
    <header className="hero">
      <div className="hero-glow" aria-hidden />
      <div className="hero-top">
        <span className={`status-pill status-${run.status}`}>
          <span className={`dot dot-${run.status}`} />
          {STATUS_LABEL[run.status]}
          {active && <span className="status-phase">· {run.phase}</span>}
        </span>
        <span className="hero-time">Started {relTime(run.created_at)}</span>
        <div className="hero-actions">
          <button className="btn ghost sm" onClick={onCopyLink} title="Copy link to this run">
            <Icon name="link" size={14} /> Copy link
          </button>
          {active ? (
            <button className="btn danger sm" onClick={onCancel}>
              <Icon name="stop" size={13} /> Cancel
            </button>
          ) : (
            <button className="btn ghost sm icon-only" onClick={onDelete} title="Delete run">
              <Icon name="trash" size={14} />
            </button>
          )}
        </div>
      </div>
      <h1 className="hero-title">{run.query}</h1>
      <div className="chips">
        <Chip icon="target" k="type" v={run.query_type ?? "planning…"} />
        <Chip icon="gauge" k="effort" v={run.effort} />
        <Chip icon="sparkles" k="lead" v={run.lead_model} accent />
        <Chip icon="users" k="workers" v={run.worker_model} />
        <Chip icon="globe" k="search" v={run.use_web ? run.search_provider : "off"} />
        {run.knowledge_base_name && <Chip icon="book" k="kb" v={run.knowledge_base_name} accent />}
        <span className="chip chip-id mono" title={run.id}>
          {run.id}
        </span>
      </div>
      {run.error && (
        <div className="alert">
          <Icon name="alert" size={15} /> {run.error}
        </div>
      )}
    </header>
  );
}

function Chip({ icon, k, v, accent }: { icon: string; k: string; v: string; accent?: boolean }) {
  return (
    <span className={`chip ${accent ? "chip-accent" : ""}`}>
      <Icon name={icon} size={12} />
      <span className="chip-k">{k}</span>
      <b>{v}</b>
    </span>
  );
}

/* ------------------------------------------------------------------ Stepper */

const STEPS: { key: Phase; label: string; icon: string; desc: string }[] = [
  { key: "plan", label: "Plan", icon: "target", desc: "Lead analyses & saves plan" },
  { key: "research", label: "Research", icon: "users", desc: "Parallel subagents" },
  { key: "synthesis", label: "Synthesis", icon: "layers", desc: "Merge findings" },
  { key: "citations", label: "Citations", icon: "quote", desc: "Attribute claims" },
  { key: "report", label: "Report", icon: "report", desc: "Final answer" },
];
const ORDER: Phase[] = ["plan", "research", "synthesis", "citations", "report", "done"];

export function Stepper({ run }: { run: RunDetail }) {
  const cur = ORDER.indexOf(run.phase);
  const finished = run.status === "complete";
  const progress = finished ? 100 : Math.min(100, (cur / (STEPS.length - 1)) * 100);
  return (
    <div className="stepper">
      <div className="stepper-track">
        <div className="stepper-fill" style={{ width: `${progress}%` }} />
      </div>
      {STEPS.map((s, i) => {
        const state =
          finished || i < cur ? "done" : i === cur ? (run.status === "running" ? "active" : run.status === "queued" ? "todo" : "stopped") : "todo";
        return (
          <div key={s.key} className={`step step-${state}`}>
            <div className="step-node">
              {state === "done" ? <Icon name="check" size={15} /> : state === "stopped" ? <Icon name="x" size={14} /> : <Icon name={s.icon} size={15} />}
            </div>
            <div className="step-text">
              <div className="step-label">{s.label}</div>
              <div className="step-desc">{s.desc}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------- Stat cards */

interface StatProps {
  icon: string;
  color: string;
  label: string;
  value: ReactNode;
  sub: string;
  meter?: number;
}

function Stat({ icon, color, label, value, sub, meter }: StatProps) {
  return (
    <div className="stat" style={{ "--c": color } as CSSProperties}>
      <div className="stat-head">
        <span className="stat-icon">
          <Icon name={icon} size={15} />
        </span>
        <span className="stat-label">{label}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
      {meter != null && (
        <div className="stat-meter">
          <div style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </div>
      )}
    </div>
  );
}

const plural = (n: number, w: string, p = `${w}s`) => `${n} ${n === 1 ? w : p}`;

export function StatCards({ run }: { run: RunDetail }) {
  const s = run.stats;
  const live = run.status === "running" && run.started_at ? Date.now() / 1000 - run.started_at : s.elapsed_s;
  return (
    <div className="stats">
      <Stat
        icon="users" color="#6366f1" label="Subagents"
        value={<>{s.subagents_done}<span className="stat-of">/{s.subagents_total}</span></>}
        sub={plural(s.batches, "batch", "batches")}
        meter={s.subagents_total ? (s.subagents_done / s.subagents_total) * 100 : 0}
      />
      <Stat icon="wrench" color="#0ea5e9" label="Tool calls" value={s.tool_calls} sub={`${plural(s.errors_recovered, "error")} recovered`} />
      <Stat
        icon="globe" color="#10b981" label="Sources" value={s.sources} sub={`${s.sources_read} read in full`}
        meter={s.sources ? (s.sources_read / s.sources) * 100 : 0}
      />
      <Stat icon="coins" color="#f59e0b" label="Tokens" value={fmtTokens(s.tokens_total)} sub={`${fmtTokens(s.tokens_in)} in · ${fmtTokens(s.tokens_out)} out`} />
      <Stat icon="clock" color="#ec4899" label="Elapsed" value={fmtDuration(live)} sub={plural(s.llm_calls, "LLM call")} />
      <Stat
        icon="quote" color="#8b5cf6" label="Citations" value={s.citations}
        sub={`${s.cited_sources} sources · ${s.coverage_pct}% coverage`} meter={s.coverage_pct}
      />
    </div>
  );
}
