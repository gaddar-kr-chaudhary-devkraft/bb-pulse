import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { RunDetail, Source, Subagent } from "../lib/types";
import { categoryMeta, fmtDuration, fmtTokens, shortUrl } from "../lib/format";
import { PageIcon, SearchIcon } from "../components/Icons";

const VISIBLE_CALLS = 5;

export function Orchestration({ run }: { run: RunDetail }) {
  const batches = Array.from(new Set(run.subagents.map((s) => s.batch))).sort();
  const sources = useMemo(() => new Map(run.sources.map((src) => [src.id, src])), [run.sources]);
  return (
    <div>
      {run.plan && (
        <div className="plan-card">
          <div className="plan-head">
            <span className="plan-badge">Lead plan</span>
            <span className="muted small">
              {run.plan.query_type} · {run.plan.planned_subagents} planned subagent{run.plan.planned_subagents === 1 ? "" : "s"}
            </span>
          </div>
          <p className="plan-approach">{run.plan.approach}</p>
          {run.plan.rationale && <p className="muted small">{run.plan.rationale}</p>}
        </div>
      )}
      {run.subagents.length === 0 && (
        <div className="empty-block">
          {run.status === "running" ? "Lead agent is planning the research…" : "No subagents were spawned."}
        </div>
      )}
      {batches.map((b) => (
        <div key={b}>
          {batches.length > 1 && <div className="batch-label">Batch {b}</div>}
          <div className="agent-grid">
            {run.subagents
              .filter((s) => s.batch === b)
              .map((s) => (
                <AgentCard key={s.task_id} s={s} runStart={run.started_at} sources={sources} />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const STATUS_TEXT: Record<Subagent["status"], string> = {
  queued: "Queued",
  running: "Running…",
  done: "Done",
  budget_reached: "Budget reached",
  failed: "Failed",
};

function AgentCard({ s, runStart, sources }: { s: Subagent; runStart: number | null; sources: Map<string, Source> }) {
  const [expanded, setExpanded] = useState(false);
  const meta = categoryMeta(s.category);
  const used = s.tool_calls.length;
  const hidden = expanded ? 0 : Math.max(0, used - VISIBLE_CALLS);
  const recent = expanded ? s.tool_calls : s.tool_calls.slice(-VISIBLE_CALLS);
  const hasMore =
    hidden > 0 || s.findings.length > 0 || s.gaps.length > 0 || !!s.summary || s.objective.length > 120 || !!s.output_format;
  const pct = Math.min(100, (used / Math.max(1, s.max_tool_calls)) * 100);
  const dur =
    s.started_t != null
      ? (s.ended_t ?? (runStart ? Date.now() / 1000 - runStart : s.started_t)) - s.started_t
      : null;

  return (
    <div className={`agent-card ${expanded ? "expanded" : ""}`} style={{ borderTopColor: meta.color }}>
      <div className="agent-head">
        <span className="agent-id">{s.task_id}</span>
        <span className="cat-tag" style={{ color: meta.color, background: meta.bg }}>
          {meta.label}
        </span>
      </div>
      <p className="agent-objective" title={expanded ? undefined : s.objective}>
        {s.objective}
      </p>

      {expanded && (s.output_format || s.tool_guidance || s.boundaries) && (
        <dl className="brief-details">
          {s.output_format && (
            <>
              <dt>Output format</dt>
              <dd>{s.output_format}</dd>
            </>
          )}
          {s.tool_guidance && (
            <>
              <dt>Tool guidance</dt>
              <dd>{s.tool_guidance}</dd>
            </>
          )}
          {s.boundaries && (
            <>
              <dt>Boundaries</dt>
              <dd>{s.boundaries}</dd>
            </>
          )}
        </dl>
      )}

      <div className="tc-head">
        <span>Tool calls</span>
        <span>
          {used} / {s.max_tool_calls}
        </span>
      </div>
      <div className="tc-bar">
        <div style={{ width: `${pct}%`, background: meta.color }} />
      </div>

      <div className="tc-list">
        {hidden > 0 && <div className="tc-more">+ {hidden} earlier calls</div>}
        {recent.map((c) => (
          <div key={c.id} className={`tc-row ${c.status === "error" ? "is-error" : ""}`} title={c.error ?? c.label}>
            {c.kind === "search" ? <SearchIcon /> : <PageIcon error={c.status === "error"} />}
            <span className="tc-label">
              {c.kind === "fetch" ? (expanded ? c.label : shortUrl(c.label)) : c.label}
              {expanded && c.error && <span className="tc-error-msg">{c.error}</span>}
            </span>
            <span className="tc-time">
              {c.status === "running" ? <span className="spinner sm" /> : c.status === "error" ? "error" : fmtDuration(c.duration_s)}
            </span>
          </div>
        ))}
        {used === 0 && <div className="tc-more">{s.status === "queued" ? "waiting for a slot…" : "planning…"}</div>}
      </div>

      {(s.summary || s.error) && (
        <div className="agent-summary">
          {expanded && s.summary ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.summary}</ReactMarkdown> : s.summary || s.error}
        </div>
      )}

      {expanded && s.findings.length > 0 && (
        <div className="agent-section">
          <div className="agent-section-title">Findings ({s.findings.length})</div>
          <ol className="findings-list">
            {s.findings.map((f, i) => (
              <li key={i}>
                <span className={`conf conf-${f.confidence}`}>{f.confidence}</span> {f.claim}{" "}
                {f.source_ids.map((sid) => {
                  const src = sources.get(sid);
                  return src ? (
                    <a key={sid} className="src-ref" href={src.url} target="_blank" rel="noreferrer" title={src.title || src.url}>
                      {sid}
                    </a>
                  ) : (
                    <span key={sid} className="src-ref">
                      {sid}
                    </span>
                  );
                })}
              </li>
            ))}
          </ol>
        </div>
      )}

      {expanded && s.gaps.length > 0 && (
        <div className="agent-section">
          <div className="agent-section-title">Gaps</div>
          <ul className="gaps-list">
            {s.gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </div>
      )}

      {hasMore && (
        <button className="view-more-btn" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "View less ▴" : "View more ▾"}
        </button>
      )}

      <div className="agent-foot">
        <span>
          <b>{s.findings.length}</b> findings
        </span>
        <span>{fmtTokens(s.tokens_in + s.tokens_out)} tok</span>
        <span>{fmtDuration(dur)}</span>
        <span className={`agent-status st-${s.status}`}>{STATUS_TEXT[s.status]}</span>
      </div>
    </div>
  );
}
