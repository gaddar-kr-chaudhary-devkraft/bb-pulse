import { useCallback, useMemo, useState, type CSSProperties } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { RunDetail, Source, Subagent, TraceEvent } from "../lib/types";
import { categoryMeta, fmtDuration, fmtTokens, shortUrl } from "../lib/format";
import { Icon, ToolBadge } from "../components/Icons";
import { LiveFeed } from "../components/LiveFeed";
import { SubagentContextModal } from "../components/SubagentContextModal";

const VISIBLE_CALLS = 5;
const VISIBLE_SOURCES = 4;

export function Orchestration({
  run,
  events,
}: {
  run: RunDetail;
  events: TraceEvent[];
}) {
  const batches = Array.from(new Set(run.subagents.map((s) => s.batch))).sort();
  const sources = useMemo(
    () => new Map(run.sources.map((src) => [src.id, src])),
    [run.sources],
  );
  const live = run.status === "running";

  return (
    <div className="orch">
      <div className="orch-top">
        <div className="card plan">
          <div className="card-head">
            <span className="card-title">
              <Icon name="target" size={15} /> Lead plan
            </span>
            {run.plan && (
              <span className="muted small">
                {run.plan.query_type} · {run.plan.planned_subagents} planned
                subagent{run.plan.planned_subagents === 1 ? "" : "s"}
              </span>
            )}
          </div>
          {run.plan ? (
            <>
              <p className="plan-approach">{run.plan.approach}</p>
              {run.plan.subtasks.length > 0 && (
                <ul className="plan-subtasks">
                  {run.plan.subtasks.map((t, i) => (
                    <li key={i}>
                      <span className="subtask-num">{i + 1}</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
              {run.plan.rationale && (
                <p className="plan-rationale">{run.plan.rationale}</p>
              )}
            </>
          ) : (
            <div className="skeleton-block">
              <div className="skeleton" style={{ width: "92%" }} />
              <div className="skeleton" style={{ width: "78%" }} />
              <div className="skeleton" style={{ width: "64%" }} />
              <span className="muted small">
                {live
                  ? "The lead agent is analysing the question…"
                  : "No plan was saved."}
              </span>
            </div>
          )}
        </div>
        <LiveFeed events={events} live={live} />
      </div>

      {run.subagents.length === 0 && (
        <div className="empty">
          <Icon name="users" size={22} />
          <span>
            {live
              ? "Subagents will appear here once the lead delegates."
              : "No subagents were spawned."}
          </span>
        </div>
      )}

      {batches.map((b) => {
        const agents = run.subagents.filter((s) => s.batch === b);
        return (
          <section key={b} className="batch">
            <div className="batch-head">
              <span className="batch-title">Batch {b}</span>
              <span className="batch-line" />
              <span className="muted small">
                {agents.length} subagent{agents.length === 1 ? "" : "s"} in
                parallel
              </span>
            </div>
            <div className="agent-grid">
              {agents.map((s) => (
                <AgentCard
                  key={s.task_id}
                  s={s}
                  run={run}
                  runStart={run.started_at}
                  sources={sources}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const STATUS_TEXT: Record<Subagent["status"], string> = {
  queued: "Queued",
  running: "Running",
  done: "Done",
  budget_reached: "Budget reached",
  failed: "Failed",
};

function AgentCard({
  s,
  run,
  runStart,
  sources,
}: {
  s: Subagent;
  run: RunDetail;
  runStart: number | null;
  sources: Map<string, Source>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const closeContext = useCallback(() => setShowContext(false), []);
  const meta = categoryMeta(s.category);
  const used = s.budget_used ?? s.tool_calls.length;
  const freeCalls = (s.free_repeats ?? 0) + (s.blocked_site_searches ?? 0);
  const hidden = expanded ? 0 : Math.max(0, used - VISIBLE_CALLS);
  const recent = expanded ? s.tool_calls : s.tool_calls.slice(-VISIBLE_CALLS);
  const pct = Math.min(100, (used / Math.max(1, s.max_tool_calls)) * 100);
  const running = s.status === "running";
  const errors = s.tool_calls.filter((c) => c.status === "error").length;
  const dur =
    s.started_t != null
      ? (s.ended_t ?? (runStart ? Date.now() / 1000 - runStart : s.started_t)) -
        s.started_t
      : null;
  const mine = useMemo(
    () =>
      [...sources.values()].filter(
        (src) =>
          src.found_by.includes(`sub:${s.task_id}`) ||
          src.found_by.includes(s.task_id),
      ),
    [sources, s.task_id],
  );
  // Pages the agent actually read come first, then cited ones.
  const agentSources = useMemo(
    () =>
      [...mine].sort(
        (a, b) =>
          Number(b.read_in_full) - Number(a.read_in_full) ||
          Number(b.cited) - Number(a.cited),
      ),
    [mine],
  );
  const shownSources = expanded
    ? agentSources
    : agentSources.slice(0, VISIBLE_SOURCES);
  const hasMore =
    hidden > 0 ||
    agentSources.length > VISIBLE_SOURCES ||
    s.findings.length > 0 ||
    s.gaps.length > 0 ||
    !!s.summary ||
    s.objective.length > 120 ||
    !!s.output_format;

  return (
    <article
      className={`agent ${running ? "is-running" : ""} ${expanded ? "expanded" : ""}`}
      style={{ "--c": meta.color } as CSSProperties}
    >
      <div className="agent-accent" />
      <header className="agent-head">
        <span className="agent-avatar">
          {s.task_id.slice(0, 2).toUpperCase()}
        </span>
        <div className="agent-titles">
          <span className="agent-id" title={s.task_id}>
            {s.task_id}
          </span>
          <span className="agent-cat">{meta.label}</span>
        </div>
        <span className={`agent-status st-${s.status}`}>
          {running && <span className="spinner xs" />}
          {STATUS_TEXT[s.status]}
        </span>
      </header>

      <p className="agent-objective" title={expanded ? undefined : s.objective}>
        {s.objective}
      </p>

      {s.wiki_pages && s.wiki_pages.length > 0 && (
        <div
          className="agent-wiki"
          title={`Wiki pages the lead assigned as context:\n${s.wiki_pages.join("\n")}`}
        >
          <Icon name="book" size={12} />
          <span>
            Wiki context
            {s.wiki_context?.length
              ? ` · ${s.wiki_context.length} passages`
              : ""}
            : {s.wiki_pages.join(" · ")}
          </span>
        </div>
      )}

      {expanded && (s.output_format || s.tool_guidance || s.boundaries) && (
        <dl className="brief">
          {s.output_format && (
            <div>
              <dt>Output format</dt>
              <dd>{s.output_format}</dd>
            </div>
          )}
          {s.tool_guidance && (
            <div>
              <dt>Tool guidance</dt>
              <dd>{s.tool_guidance}</dd>
            </div>
          )}
          {s.boundaries && (
            <div>
              <dt>Boundaries</dt>
              <dd>{s.boundaries}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="budget">
        <div className="budget-head">
          <span>Tool budget</span>
          <span>
            <b>{used}</b> / {s.max_tool_calls}
            {errors > 0 && (
              <span className="budget-err" title={s.refunded ? `${s.refunded} failed call(s) were refunded and do not count against the budget` : undefined}>
                {" "}· {errors} failed{s.refunded ? ` (${s.refunded} refunded)` : ""}
              </span>
            )}
            {freeCalls > 0 && (
              <span className="budget-free" title="Repeated or reworded searches and over-limit site: searches answered from earlier results — not charged">
                {" "}· {freeCalls} free
              </span>
            )}
          </span>
        </div>
        <div className={`budget-bar ${running ? "shimmer" : ""}`}>
          <div style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="calls">
        {hidden > 0 && (
          <button className="calls-more" onClick={() => setExpanded(true)}>
            + {hidden} earlier call{hidden === 1 ? "" : "s"}
          </button>
        )}
        {recent.map((c) => (
          <div
            key={c.id}
            className={`call ${c.status === "error" ? "is-error" : ""}`}
            title={c.error ?? c.label}
          >
            <ToolBadge kind={c.kind} error={c.status === "error"} />
            <span className="call-label">
              {c.kind === "fetch" && /^https?:\/\//i.test(c.label) ? (
                <a
                  className="call-link"
                  href={c.label}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open ${c.label}`}
                >
                  {expanded ? c.label : shortUrl(c.label)}
                </a>
              ) : (
                c.label
              )}
              {expanded && c.error && (
                <span className="call-error">{c.error}</span>
              )}
            </span>
            <span className="call-time">
              {c.status === "running" ? (
                <span className="spinner xs" />
              ) : c.status === "error" ? (
                "error"
              ) : (
                fmtDuration(c.duration_s)
              )}
            </span>
          </div>
        ))}
        {used === 0 && (
          <div className="calls-empty">
            {s.status === "queued"
              ? "Waiting for a free slot…"
              : running
                ? "Planning first queries…"
                : "No tool calls."}
          </div>
        )}
      </div>

      {(s.summary || s.error) && (
        <div className="agent-summary">
          {expanded && s.summary ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {s.summary}
            </ReactMarkdown>
          ) : (
            s.summary || s.error
          )}
        </div>
      )}

      {agentSources.length > 0 && (
        <div className="agent-section">
          <div className="section-title">
            <Icon name="link" size={12} /> Sources · {agentSources.length}
          </div>
          <ul className="agent-sources">
            {shownSources.map((src) => (
              <li key={src.id}>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  title={src.title ? `${src.title}\n${src.url}` : src.url}
                >
                  <img
                    className="as-fav"
                    src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(src.domain)}&sz=32`}
                    alt=""
                    loading="lazy"
                    onError={(e) =>
                      (e.currentTarget.style.visibility = "hidden")
                    }
                  />
                  <span className="as-text">
                    <span className="as-title">
                      {src.title || shortUrl(src.url)}
                    </span>
                    <span className="as-domain">{src.domain}</span>
                  </span>
                  <span className="as-tags">
                    {src.read_in_full && (
                      <span
                        className="as-tag read"
                        title="Page was opened and read in full"
                      >
                        read
                      </span>
                    )}
                    {src.cited && (
                      <span
                        className="as-tag cited"
                        title="Cited in the final report"
                      >
                        [{src.citation_number ?? "✓"}]
                      </span>
                    )}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {!expanded && agentSources.length > VISIBLE_SOURCES && (
            <button
              className="calls-more as-more"
              onClick={() => setExpanded(true)}
            >
              + {agentSources.length - VISIBLE_SOURCES} more source
              {agentSources.length - VISIBLE_SOURCES === 1 ? "" : "s"}
            </button>
          )}
        </div>
      )}

      {expanded && s.findings.length > 0 && (
        <div className="agent-section">
          <div className="section-title">Findings · {s.findings.length}</div>
          <ol className="findings">
            {s.findings.map((f, i) => (
              <li key={i}>
                <span className={`conf conf-${f.confidence}`}>
                  {f.confidence}
                </span>
                <span>
                  {f.claim}{" "}
                  {f.source_ids.map((sid) => {
                    const src = sources.get(sid);
                    return src ? (
                      <a
                        key={sid}
                        className="src-ref"
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        title={src.title || src.url}
                      >
                        {sid}
                      </a>
                    ) : (
                      <span key={sid} className="src-ref">
                        {sid}
                      </span>
                    );
                  })}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {expanded && s.gaps.length > 0 && (
        <div className="agent-section">
          <div className="section-title">Gaps</div>
          <ul className="gaps">
            {s.gaps.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        </div>
      )}

      <footer className="agent-foot">
        <span title="Findings">
          <Icon name="sparkles" size={13} /> <b>{s.findings.length}</b>
        </span>
        <span title="Sources found">
          <Icon name="link" size={13} /> <b>{agentSources.length}</b>
        </span>
        <span title="Tokens">
          <Icon name="coins" size={13} />{" "}
          {fmtTokens(s.tokens_in + s.tokens_out)}
        </span>
        <span title="Duration">
          <Icon name="clock" size={13} /> {fmtDuration(dur)}
        </span>
        <div className="agent-actions">
          {s.status !== "queued" && (
            <button
              className="view-more ctx-btn"
              onClick={() => setShowContext(true)}
              title="See the prompt, wiki passages, search results and pages this subagent worked with"
            >
              <Icon name="terminal" size={13} /> Context
            </button>
          )}
          {hasMore && (
            <button
              className="view-more"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? "View less" : "View more"}
              <Icon
                name="chevron"
                size={13}
                style={{ transform: expanded ? "rotate(180deg)" : undefined }}
              />
            </button>
          )}
        </div>
      </footer>
      {showContext && (
        <SubagentContextModal
          run={run}
          s={s}
          sources={sources}
          live={running}
          onClose={closeContext}
        />
      )}
    </article>
  );
}
