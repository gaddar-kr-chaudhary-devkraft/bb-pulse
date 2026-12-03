import type { TraceEvent } from "../lib/types";

const HIDDEN = new Set(["llm_call", "phase"]);

function tone(type: string): string {
  if (type.includes("error")) return "red";
  if (type === "thought") return "violet";
  if (type.startsWith("tool")) return "sky";
  if (type === "plan" || type === "report_ready" || type === "agent_end") return "green";
  if (type.startsWith("batch") || type === "agent_start") return "indigo";
  return "slate";
}

export function LiveFeed({ events, live }: { events: TraceEvent[]; live: boolean }) {
  const recent = events.filter((e) => !HIDDEN.has(e.type)).slice(-9).reverse();
  return (
    <div className="card feed">
      <div className="card-head">
        <span className="card-title">{live ? "Live activity" : "Latest activity"}</span>
        {live && (
          <span className="live-badge">
            <span className="live-dot" /> LIVE
          </span>
        )}
      </div>
      <ol className="feed-list">
        {recent.length === 0 && <li className="muted small">Waiting for events…</li>}
        {recent.map((e) => (
          <li key={e.seq} className={`feed-item tone-${tone(e.type)}`}>
            <span className="feed-dot" />
            <div className="feed-body">
              <div className="feed-meta">
                <span className="feed-type">{e.type.replace(/_/g, " ")}</span>
                <span className="feed-agent">{e.agent.replace(/^sub:/, "")}</span>
                <span className="feed-t">{e.t.toFixed(1)}s</span>
              </div>
              <div className="feed-detail">{e.detail}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
