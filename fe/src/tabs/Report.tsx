import { useEffect, useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../lib/api";
import { slugify } from "../lib/format";
import type { RunDetail } from "../lib/types";
import { Icon } from "../components/Icons";
import { ScoreRing } from "../components/ScoreRing";

function textOf(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(textOf).join("");
  if (children && typeof children === "object" && "props" in children) {
    return textOf((children as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

interface Props {
  run: RunDetail;
  onEvaluated: (r: RunDetail) => void;
  toast: (msg: string, kind?: "ok" | "err") => void;
}

export function Report({ run, onEvaluated, toast }: Props) {
  const [md, setMd] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    if (!run.report_ready) return;
    api.getReport(run.id).then((r) => setMd(r.markdown.replace(/^\s*REPORT:\s*/, ""))).catch((e) => toast(e.message, "err"));
  }, [run.id, run.report_ready, toast]);

  const toc = useMemo(() => {
    if (!md) return [];
    return md
      .split("\n")
      .map((l) => l.match(/^(#{2,3})\s+(.+)$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => ({ level: m[1].length, text: m[2].replace(/[*_`]/g, ""), id: slugify(m[2].replace(/[*_`]/g, "")) }));
  }, [md]);

  const words = useMemo(() => (md ? md.replace(/\[[^\]]*\]\([^)]*\)/g, "").split(/\s+/).length : 0), [md]);

  const evaluate = async () => {
    setEvaluating(true);
    try {
      onEvaluated(await api.evaluate(run.id));
      toast("Evaluation complete");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setEvaluating(false);
    }
  };

  const copy = async () => {
    if (!md) return;
    try {
      await navigator.clipboard.writeText(`# ${run.query}\n\n${md}`);
      toast("Report copied as Markdown");
    } catch {
      toast("Clipboard not available", "err");
    }
  };

  const download = () => {
    if (!md) return;
    const url = URL.createObjectURL(new Blob([`# ${run.query}\n\n${md}`], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${run.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!run.report_ready) {
    return (
      <div className="empty tall">
        {run.status === "running" ? <span className="spinner lg" /> : <Icon name="report" size={22} />}
        <span>{run.status === "running" ? `Writing the report — currently in the ${run.phase} phase…` : "No report was produced for this run."}</span>
      </div>
    );
  }

  const heading = (Tag: "h2" | "h3") =>
    function H({ children }: { children?: ReactNode }) {
      return <Tag id={slugify(textOf(children))}>{children}</Tag>;
    };

  const ev = run.evaluation;
  return (
    <div className="report">
      <aside className="report-side">
        <div className="card toc">
          <div className="section-title">Contents</div>
          <nav>
            {toc.map((t) => (
              <a key={t.id + t.text} href={`#${t.id}`} className={`toc-l${t.level}`} onClick={(e) => {
                e.preventDefault();
                document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}>
                {t.text}
              </a>
            ))}
          </nav>
          <div className="toc-meta">
            <span>{words.toLocaleString()} words</span>
            <span>{run.stats.citations} citations</span>
          </div>
        </div>

        <div className="card judge">
          <div className="section-title">LLM judge</div>
          {ev ? (
            <>
              <div className="judge-top">
                <ScoreRing value={ev.overall} label="overall" />
                <span className={`judge-badge ${ev.passed ? "pass" : "fail"}`}>
                  <Icon name={ev.passed ? "check" : "x"} size={12} /> {ev.passed ? "Pass" : "Fail"}
                </span>
              </div>
              <div className="judge-scores">
                {Object.entries(ev.scores).map(([k, v]) => (
                  <div key={k} className="judge-score">
                    <div className="judge-score-head">
                      <span>{k.replace(/_/g, " ")}</span>
                      <b>{v.toFixed(2)}</b>
                    </div>
                    <div className="judge-bar">
                      <div style={{ width: `${v * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              {ev.facts && Object.keys(ev.facts).length > 0 && (
                <ul className="facts compact">
                  {Object.entries(ev.facts).map(([f, ok]) => (
                    <li key={f} className={ok ? "ok" : "miss"}>
                      <Icon name={ok ? "check" : "x"} size={12} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}
              {ev.notes && <p className="judge-notes">{ev.notes}</p>}
            </>
          ) : (
            <p className="muted small">Score this report for factual accuracy, citation accuracy, completeness, source quality and tool efficiency.</p>
          )}
          <button className="btn primary block" onClick={evaluate} disabled={evaluating}>
            {evaluating ? <span className="spinner light" /> : <Icon name="gauge" size={14} />}
            {evaluating ? "Evaluating…" : ev ? "Re-evaluate" : "Evaluate report"}
          </button>
        </div>
      </aside>

      <div className="report-main">
        <div className="report-toolbar">
          <span className="muted small">Final report · cited by CitationAgent</span>
          <div className="toolbar-actions">
            <button className="btn ghost sm" onClick={copy} disabled={!md}>
              <Icon name="copy" size={14} /> Copy
            </button>
            <button className="btn ghost sm" onClick={download} disabled={!md}>
              <Icon name="download" size={14} /> Download .md
            </button>
          </div>
        </div>
        <article className="card markdown">
          {md == null ? (
            <div className="skeleton-block">
              {[90, 75, 82, 60, 88, 70].map((w, i) => (
                <div key={i} className="skeleton" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h2: heading("h2"),
                h3: heading("h3"),
                a: ({ node: _n, children, href, ...props }) => {
                  const isCite = /^\[\d+\]$/.test(textOf(children));
                  return (
                    <a {...props} href={href} target="_blank" rel="noreferrer" className={isCite ? "cite" : undefined}>
                      {isCite ? textOf(children).slice(1, -1) : children}
                    </a>
                  );
                },
              }}
            >
              {md}
            </ReactMarkdown>
          )}
        </article>
      </div>
    </div>
  );
}
