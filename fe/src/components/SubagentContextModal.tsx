import { memo, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api, type ContextMessage, type SubagentContext } from "../lib/api";
import type { RunDetail, Source, Subagent } from "../lib/types";
import { fmtTokens } from "../lib/format";
import { Icon } from "./Icons";

type Kind = "prompt" | "kb" | "web" | "page" | "agent" | "note";
type Filter = "all" | Kind;

interface Step {
  key: string;
  kind: Kind;
  title: string;
  subtitle?: string;
  body: string;
  calls?: { name: string; args: string }[];
  wiki?: boolean;
}

const KIND_LABEL: Record<Kind, string> = {
  prompt: "Prompt",
  kb: "Wiki / KB",
  web: "Web search",
  page: "Page read",
  agent: "Agent",
  note: "Instruction",
};

const TOOL_KIND: Record<string, Kind> = { search_knowledge_base: "kb", web_search: "web", fetch_url: "page" };
const PREVIEW = 700;

function prettyArgs(raw: string): string {
  try {
    const a = JSON.parse(raw || "{}");
    if (typeof a.query === "string" && Object.keys(a).length === 1) return a.query;
    if (typeof a.url === "string" && Object.keys(a).length === 1) return a.url;
    if (typeof a.thought === "string" && Object.keys(a).length === 1) return a.thought;
    return JSON.stringify(a, null, 2);
  } catch {
    return raw;
  }
}

function toSteps(messages: ContextMessage[]): Step[] {
  const calls = new Map<string, { name: string; args: string }>();
  const steps: Step[] = [];
  messages.forEach((m, i) => {
    const key = `${i}`;
    if (m.role === "system") {
      steps.push({ key, kind: "prompt", title: "System prompt", subtitle: "task brief, rules, budget, time window", body: m.content });
    } else if (m.role === "user" && m.content.startsWith("<assigned_wiki_context>")) {
      const body = m.content.replace(/^<assigned_wiki_context>\s*/, "").replace(/\s*<\/assigned_wiki_context>$/, "");
      const n = (body.match(/^\[S\d+\]/gm) ?? []).length;
      const pages = /pages assigned: ([^)]*)\)/.exec(body)?.[1];
      steps.push({ key, kind: "kb", title: `Wiki pages context · assigned by lead · ${n} passage${n === 1 ? "" : "s"}`, subtitle: pages ? `Pages: ${pages}` : undefined, body, wiki: true });
    } else if (m.role === "user") {
      steps.push({ key, kind: "note", title: "Instruction", body: m.content });
    } else if (m.role === "assistant") {
      const tc = (m.tool_calls ?? []).map((c) => {
        const v = { name: c.function.name, args: prettyArgs(c.function.arguments) };
        calls.set(c.id, v);
        return v;
      });
      const done = tc.find((c) => c.name === "complete_task");
      steps.push({
        key,
        kind: "agent",
        title: done ? "Agent → complete_task (final findings)" : tc.length ? `Agent → ${tc.length} tool call${tc.length === 1 ? "" : "s"}` : "Agent",
        body: m.content || "",
        calls: tc,
      });
    } else {
      const c = calls.get(m.tool_call_id ?? "");
      const kind = (c && TOOL_KIND[c.name]) || "agent";
      const cached = m.content.startsWith("(Already retrieved");
      const err = m.content.startsWith("ERROR:") || m.content.startsWith("Skipped");
      steps.push({
        key,
        kind,
        title: `${c?.name ?? "tool"} result${cached ? " · reused (free)" : ""}${err ? " · not run / failed" : ""}`,
        subtitle: c?.args,
        body: m.content,
      });
    }
  });
  return steps;
}

const StepBody = memo(function StepBody({ text, open = false }: { text: string; open?: boolean }) {
  const [full, setFull] = useState(open);
  if (!text) return null;
  const long = text.length > PREVIEW;
  return (
    <>
      <pre className="ctx-pre">{full || !long ? text : text.slice(0, PREVIEW) + " …"}</pre>
      {long && (
        <button className="calls-more" onClick={() => setFull((v) => !v)}>
          {full ? "Show less" : `Show all · ${fmtTokens(Math.round(text.length / 4))} tokens`}
        </button>
      )}
    </>
  );
});

const CALL_PREVIEW = 400;

const StepView = memo(function StepView({ s }: { s: Step }) {
  return (
    <section className={`ctx-step k-${s.kind} ${s.wiki ? "ctx-wiki" : ""}`}>
      <div className="ctx-step-head">
        <span className={`ctx-tag k-${s.kind}`}>{KIND_LABEL[s.kind]}</span>
        <span className="ctx-step-title">{s.title}</span>
      </div>
      {s.subtitle && <div className="ctx-sub">{s.subtitle.length > CALL_PREVIEW ? s.subtitle.slice(0, CALL_PREVIEW) + " …" : s.subtitle}</div>}
      {s.calls && s.calls.length > 0 && (
        <ul className="ctx-calls">
          {s.calls.map((c, i) => (
            <li key={i}>
              <code>{c.name}</code>
              {c.args.length > CALL_PREVIEW ? <StepBody text={c.args} /> : <span>{c.args}</span>}
            </li>
          ))}
        </ul>
      )}
      <StepBody text={s.body} open={s.wiki} />
    </section>
  );
});

function LeadBrief({ run, s, sources }: { run: RunDetail; s: Subagent; sources: Map<string, Source> }) {
  const wikiSrc = (s.wiki_context ?? []).map((id) => sources.get(id)).filter(Boolean) as Source[];
  const rows: [string, React.ReactNode][] = [
    ["Models", <>Lead <b>{run.lead_model}</b> → subagent <b>{run.worker_model}</b></>],
    ["User query", run.query],
    ["Task", <>{s.task_id} · {s.category} · batch {s.batch} · budget {s.max_tool_calls} tool calls</>],
    ["Objective", s.objective],
    ["Output format", s.output_format],
    ["Tool guidance", s.tool_guidance],
    ["Boundaries", s.boundaries],
    ["Tools", [run.knowledge_base_name && `search_knowledge_base (${run.knowledge_base_name})`, run.use_web && "web_search, fetch_url", "think, complete_task"].filter(Boolean).join(" · ")],
  ];
  return (
    <section className="ctx-step k-prompt ctx-brief">
      <div className="ctx-step-head">
        <span className="ctx-tag k-prompt">Lead → subagent</span>
        <span className="ctx-step-title">Brief from the lead agent</span>
      </div>
      <dl className="ctx-dl">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt>Wiki pages</dt>
          <dd>
            {s.wiki_pages?.length ? (
              <>
                {s.wiki_pages.join(" · ")}
                {wikiSrc.length > 0 && (
                  <ul className="ctx-wiki-list">
                    {wikiSrc.map((w) => (
                      <li key={w.id}>
                        <b>[{w.id}]</b> {w.title}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : run.knowledge_base_name ? (
              <span className="muted">None assigned. This run started before wiki pages were attached to briefs, or the lead picked none.</span>
            ) : (
              <span className="muted">No knowledge base attached to this run.</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function explainError(e: string): string {
  if (/^"?not found"?$/i.test(e.trim()))
    return "The backend is running old code without the context endpoint. Restart it (Ctrl+C, then `python run.py` in be/) to load the full transcript: system prompt, wiki passages and every tool result.";
  return e;
}

export const SubagentContextModal = memo(function SubagentContextModal({
  run,
  s: sub,
  sources,
  live,
  onClose,
}: {
  run: RunDetail;
  s: Subagent;
  sources: Map<string, Source>;
  live: boolean;
  onClose: () => void;
}) {
  const runId = run.id;
  const taskId = sub.task_id;
  const [data, setData] = useState<SubagentContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let stop = false;
    const load = () =>
      api
        .getSubagentContext(runId, taskId)
        .then((d) => {
          if (stop) return;
          setError(null);
          setData((prev) =>
            prev && prev.messages.length === d.messages.length && prev.final === d.final && prev.used === d.used ? prev : d,
          );
        })
        .catch((e) => !stop && setError(String(e?.message ?? e)));
    load();
    const t = live ? window.setInterval(load, 4000) : undefined;
    return () => {
      stop = true;
      if (t) window.clearInterval(t);
    };
  }, [runId, taskId, live]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const steps = useMemo(() => (data ? toSteps(data.messages) : []), [data]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    steps.forEach((s) => (c[s.kind] = (c[s.kind] ?? 0) + 1));
    return c;
  }, [steps]);
  const totalChars = useMemo(() => (data ? data.messages.reduce((n, m) => n + (m.content?.length ?? 0), 0) : 0), [data]);
  const shown = filter === "all" ? steps : steps.filter((s) => s.kind === filter);

  const copy = () => data && navigator.clipboard?.writeText(JSON.stringify(data.messages, null, 2));

  return createPortal(
    <div className="modal-backdrop ctx-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal ctx-modal" role="dialog" aria-modal="true" aria-label={`Context of ${taskId}`}>
        <header className="modal-head">
          <div>
            <h2>
              <Icon name="terminal" size={18} /> Context · {taskId}
            </h2>
            <p className="muted small">
              Exactly what this subagent's model saw, in order: its prompt, its tool calls, and every result returned to it.
              {data && (
                <>
                  {" "}
                  {data.model} · {data.used}/{data.max_tool_calls} budgeted calls · ~{fmtTokens(Math.round(totalChars / 4))} tokens of
                  context{live && !data.final ? " · updating live" : ""}
                </>
              )}
            </p>
          </div>
          <div className="ctx-actions">
            <button className="btn ghost sm" onClick={copy} disabled={!data} title="Copy raw messages as JSON">
              <Icon name="copy" size={14} /> Copy JSON
            </button>
            <button className="btn ghost sm icon-only" onClick={onClose} title="Close (Esc)">
              <Icon name="x" size={16} />
            </button>
          </div>
        </header>

        {data?.reconstructed && (
          <div className="ctx-note">
            This run started before full context recording, so only the brief, the tool calls and short excerpts of each
            source (~500 characters) are shown. Restart the backend and start a new run to see the complete context.
          </div>
        )}
        <div className="ctx-filters">
          {(["all", "prompt", "kb", "web", "page", "agent"] as Filter[]).map((f) => {
            const n = f === "all" ? steps.length : counts[f] ?? 0;
            return (
              <button key={f} className={`ctx-chip k-${f} ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)} disabled={f !== "all" && !n}>
                {f === "all" ? "All" : KIND_LABEL[f]} <span>{n}</span>
              </button>
            );
          })}
        </div>

        <div className="ctx-body">
          <LeadBrief run={run} s={sub} sources={sources} />
          {error && !data && <div className="ctx-empty ctx-err">{explainError(error)}</div>}
          {!error && !data && <div className="ctx-empty"><span className="spinner xs" /> Loading full transcript…</div>}
          {shown.map((s) => (
            <StepView key={s.key} s={s} />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
});
