import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "../lib/api";
import type { RunDetail } from "../lib/types";

export function Report({ run, onEvaluated }: { run: RunDetail; onEvaluated: (r: RunDetail) => void }) {
  const [md, setMd] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    if (!run.report_ready) return;
    api.getReport(run.id).then((r) => setMd(r.markdown)).catch((e) => setErr(e.message));
  }, [run.id, run.report_ready]);

  const evaluate = async () => {
    setEvaluating(true);
    setErr(null);
    try {
      onEvaluated(await api.evaluate(run.id));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setEvaluating(false);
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
      <div className="empty-block">
        {run.status === "running" ? `Report will appear here once the ${run.phase} phase finishes…` : "No report was produced."}
      </div>
    );
  }

  const ev = run.evaluation;
  return (
    <div className="report-wrap">
      <div className="report-toolbar">
        <button className="ghost-btn" onClick={download} disabled={!md}>
          Download .md
        </button>
        <button className="ghost-btn" onClick={evaluate} disabled={evaluating}>
          {evaluating ? "Evaluating…" : ev ? "Re-run LLM judge" : "Evaluate with LLM judge"}
        </button>
      </div>
      {ev && (
        <div className="eval-card">
          <div className="eval-head">
            <span className={`eval-badge ${ev.passed ? "pass" : "fail"}`}>{ev.passed ? "PASS" : "FAIL"}</span>
            <span className="eval-overall">Overall {ev.overall.toFixed(2)}</span>
          </div>
          <div className="eval-scores">
            {Object.entries(ev.scores).map(([k, v]) => (
              <div key={k} className="eval-score">
                <span>{k.replace(/_/g, " ")}</span>
                <div className="eval-bar">
                  <div style={{ width: `${v * 100}%` }} />
                </div>
                <b>{v.toFixed(2)}</b>
              </div>
            ))}
          </div>
          {ev.notes && <p className="muted small">{ev.notes}</p>}
        </div>
      )}
      {err && <div className="run-error">{err}</div>}
      <article className="markdown">
        {md == null ? (
          <div className="muted">Loading…</div>
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{ a: ({ node: _n, ...props }) => <a {...props} target="_blank" rel="noreferrer" /> }}
          >
            {md}
          </ReactMarkdown>
        )}
      </article>
    </div>
  );
}
