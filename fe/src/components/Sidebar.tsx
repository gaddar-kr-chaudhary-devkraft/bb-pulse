import { useState } from "react";
import type { Effort, RunSummary } from "../lib/types";
import { fmtTokens } from "../lib/format";
import { LogoIcon, PlayIcon, RefreshIcon } from "./Icons";

interface Props {
  runs: RunSummary[];
  activeId: string | null;
  onStart: (query: string, effort: Effort) => Promise<void>;
  onRefresh: () => void;
  onSelect: (id: string) => void;
}

const EFFORTS: { value: Effort; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export function Sidebar({ runs, activeId, onStart, onRefresh, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [effort, setEffort] = useState<Effort>("auto");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (query.trim().length < 3 || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await onStart(query.trim(), effort);
      setQuery("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="sidebar">
      <div className="brand" onClick={() => (window.location.hash = "#/")} role="button">
        <LogoIcon />
        <div>
          <div className="brand-title">Multi Agent Research</div>
          <div className="brand-sub">Multi-agent research · LLM &amp; product</div>
        </div>
      </div>

      <div className="section-label">New research</div>
      <textarea
        className="query-input"
        placeholder="e.g. Compare LangGraph, CrewAI and OpenAI Agents SDK for production agents"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
        }}
      />
      <div className="segmented">
        {EFFORTS.map((e) => (
          <button key={e.value} className={effort === e.value ? "active" : ""} onClick={() => setEffort(e.value)}>
            {e.label}
          </button>
        ))}
      </div>
      <button className="primary-btn" onClick={submit} disabled={busy || query.trim().length < 3}>
        <PlayIcon /> {busy ? "Starting…" : "Start research"}
      </button>
      {err && <div className="form-error">{err}</div>}

      <div className="recent-head">
        <span className="section-label">Recent runs</span>
        <button className="icon-btn" onClick={onRefresh} title="Refresh">
          <RefreshIcon />
        </button>
      </div>
      <div className="recent-list">
        {runs.length === 0 && <div className="muted small">No runs yet.</div>}
        {runs.map((r) => (
          <button
            key={r.id}
            className={`recent-item ${r.id === activeId ? "active" : ""}`}
            onClick={() => onSelect(r.id)}
            title={r.query}
          >
            <div className="recent-q">{r.query}</div>
            <div className="recent-meta">
              <span className={`dot dot-${r.status}`} />
              {r.status === "complete" ? "done" : r.status} · {r.query_type ?? r.effort} · {r.subagents} agents ·{" "}
              {fmtTokens(r.tokens_total)} tok
            </div>
          </button>
        ))}
      </div>
    </aside>
  );
}
