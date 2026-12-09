import { forwardRef, useMemo, useState } from "react";
import type { Effort, KnowledgeBase, RunSummary } from "../lib/types";
import { dayBucket, fmtTokens, relTime } from "../lib/format";
import type { Theme } from "../lib/theme";
import { Icon, Logo, PlayIcon } from "./Icons";

interface Props {
  runs: RunSummary[];
  activeId: string | null;
  draft: string;
  setDraft: (v: string) => void;
  effort: Effort;
  setEffort: (e: Effort) => void;
  onStart: () => Promise<void>;
  onRefresh: () => void;
  onSelect: (id: string) => void;
  theme: Theme;
  onToggleTheme: () => void;
  kbs: KnowledgeBase[];
  kbId: string | null;
  setKbId: (id: string | null) => void;
  useWeb: boolean;
  setUseWeb: (v: boolean) => void;
  onManageKb: () => void;
  section: "run" | "evals";
}

const EFFORTS: { value: Effort; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "Lead agent scales effort to the question" },
  { value: "low", label: "Low", hint: "1 subagent · up to 8 tool calls" },
  { value: "medium", label: "Med", hint: "Up to 4 subagents · 16 tool calls each · 2 batches" },
  { value: "high", label: "High", hint: "Deep research · up to 8 subagents · 30 tool calls each · 3 batches" },
];

const BUCKETS = ["Today", "Yesterday", "This week", "Earlier"] as const;

export const Sidebar = forwardRef<HTMLTextAreaElement, Props>(function Sidebar(
  { runs, activeId, draft, setDraft, effort, setEffort, onStart, onRefresh, onSelect, theme, onToggleTheme, kbs, kbId, setKbId, useWeb, setUseWeb, onManageKb, section },
  inputRef,
) {
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");

  const submit = async () => {
    if (draft.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await onStart();
    } finally {
      setBusy(false);
    }
  };

  const grouped = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const list = f ? runs.filter((r) => r.query.toLowerCase().includes(f)) : runs;
    const map = new Map<string, RunSummary[]>();
    for (const r of list) {
      const b = dayBucket(r.created_at);
      map.set(b, [...(map.get(b) ?? []), r]);
    }
    return BUCKETS.filter((b) => map.has(b)).map((b) => [b, map.get(b)!] as const);
  }, [runs, filter]);

  const hint = EFFORTS.find((e) => e.value === effort)?.hint;
  const kb = kbs.find((k) => k.id === kbId) ?? null;

  return (
    <aside className="sidebar">
      <div className="sb-top">
        <a className="brand" href="#/">
          <Logo />
          <div>
            <div className="brand-title">Multi Agent Research</div>
            <div className="brand-sub">Orchestrated LLM research</div>
          </div>
        </a>
        <button className="sb-icon-btn" onClick={onToggleTheme} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        </button>
      </div>

      <nav className="sb-nav">
        <a href="#/" className={section === "run" ? "active" : ""}>
          <Icon name="sparkles" size={14} /> Research
        </a>
        <a href="#/evals" className={section === "evals" ? "active" : ""}>
          <Icon name="gauge" size={14} /> Evals
        </a>
      </nav>

      <div className="composer">
        <div className="composer-label">
          <Icon name="sparkles" size={13} /> New research
        </div>
        <textarea
          ref={inputRef}
          className="composer-input"
          placeholder="Ask a research question… e.g. Compare LangGraph, CrewAI and OpenAI Agents SDK for production agents"
          value={draft}
          maxLength={2000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        <div className="effort">
          {EFFORTS.map((e) => (
            <button key={e.value} className={effort === e.value ? "active" : ""} onClick={() => setEffort(e.value)} title={e.hint}>
              {e.label}
            </button>
          ))}
        </div>
        <div className="effort-hint">{hint}</div>

        <div className="kb-picker">
          <div className="kb-picker-head">
            <span>
              <Icon name="book" size={12} /> Knowledge base <em>optional</em>
            </span>
            <button className="kb-manage" onClick={onManageKb}>
              Manage
            </button>
          </div>
          <div className="kb-select-wrap">
            <select
              className="kb-select"
              value={kbId ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "__new") onManageKb();
                else setKbId(v || null);
              }}
            >
              <option value="">None — web research only</option>
              {kbs.map((k) => (
                <option key={k.id} value={k.id} disabled={k.document_count === 0}>
                  {k.name} ({k.document_count} docs)
                </option>
              ))}
              <option value="__new">+ Create / upload…</option>
            </select>
            <Icon name="chevron" size={13} className="kb-select-caret" />
          </div>
          {kb && (
            <label className="kb-web-toggle">
              <input type="checkbox" checked={useWeb} onChange={(e) => setUseWeb(e.target.checked)} />
              <span className="switch" aria-hidden />
              <span>{useWeb ? "Also search the web" : "Knowledge base only"}</span>
            </label>
          )}
        </div>
        <button className="start-btn" onClick={submit} disabled={busy || draft.trim().length < 3}>
          {busy ? <span className="spinner light" /> : <PlayIcon />}
          <span>{busy ? "Starting…" : "Start research"}</span>
        </button>
      </div>

      <div className="sb-section-head">
        <span>Recent runs</span>
        <button className="sb-icon-btn sm" onClick={onRefresh} title="Refresh">
          <Icon name="refresh" size={13} />
        </button>
      </div>
      <div className="sb-filter">
        <Icon name="search" size={13} />
        <input placeholder="Filter runs" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>

      <div className="recent-list">
        {runs.length === 0 && <div className="sb-empty">No runs yet — start your first research above.</div>}
        {runs.length > 0 && grouped.length === 0 && <div className="sb-empty">No runs match “{filter}”.</div>}
        {grouped.map(([bucket, items]) => (
          <div key={bucket} className="recent-group">
            <div className="recent-bucket">{bucket}</div>
            {items.map((r) => (
              <button
                key={r.id}
                className={`recent-item ${r.id === activeId ? "active" : ""}`}
                onClick={() => onSelect(r.id)}
                title={r.query}
              >
                <div className="recent-q">{r.query}</div>
                <div className="recent-meta">
                  <span className={`dot dot-${r.status}`} />
                  <span>{r.query_type ?? r.effort}</span>
                  <span className="sep">·</span>
                  <span>{r.subagents} agents</span>
                  <span className="sep">·</span>
                  <span>{fmtTokens(r.tokens_total)}</span>
                  <span className="recent-time">{relTime(r.created_at)}</span>
                </div>
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="sb-foot">
        <kbd>/</kbd> focus composer <span className="sep">·</span> <kbd>Ctrl ↵</kbd> start
      </div>
    </aside>
  );
});
