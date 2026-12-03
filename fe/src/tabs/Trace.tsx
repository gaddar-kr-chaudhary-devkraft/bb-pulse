import { useMemo, useState } from "react";
import type { TraceEvent } from "../lib/types";
import { Icon } from "../components/Icons";

function tone(type: string): string {
  if (type.includes("error")) return "red";
  if (type === "thought") return "violet";
  if (type === "llm_call") return "sky";
  if (type.startsWith("tool")) return "teal";
  if (type === "plan" || type === "report_ready" || type === "evaluation") return "green";
  if (type.startsWith("batch") || type.startsWith("agent") || type.startsWith("run")) return "indigo";
  return "slate";
}

export function Trace({ events }: { events: TraceEvent[] }) {
  const [type, setType] = useState("all");
  const [agent, setAgent] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const types = useMemo(() => Array.from(new Set(events.map((e) => e.type))).sort(), [events]);
  const agents = useMemo(() => Array.from(new Set(events.map((e) => e.agent).filter(Boolean))), [events]);
  const needle = q.trim().toLowerCase();
  const rows = events.filter(
    (e) =>
      (type === "all" || e.type === type) &&
      (agent === "all" || e.agent === agent) &&
      (!needle || e.detail.toLowerCase().includes(needle)),
  );

  return (
    <div>
      <div className="toolbar">
        <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All events</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select className="select" value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="all">All agents</option>
          {agents.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <div className="search">
          <Icon name="search" size={14} />
          <input placeholder="Search event details…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span className="muted small nowrap">
          {rows.length} / {events.length} events
        </span>
      </div>
      <div className="card trace">
        <div className="trace-row trace-head">
          <span>time</span>
          <span>event</span>
          <span>agent</span>
          <span>detail</span>
        </div>
        {rows.map((e) => (
          <div key={e.seq} className={`trace-row ${open === e.seq ? "open" : ""}`} onClick={() => setOpen(open === e.seq ? null : e.seq)}>
            <span className="tr-t mono">{e.t.toFixed(1)}s</span>
            <span>
              <span className={`ev-chip tone-${tone(e.type)}`}>{e.type}</span>
            </span>
            <span className="tr-agent mono">{e.agent}</span>
            <span className="tr-detail mono">{e.detail}</span>
            {open === e.seq && Object.keys(e.data).length > 0 && <pre className="tr-data">{JSON.stringify(e.data, null, 2)}</pre>}
          </div>
        ))}
        {rows.length === 0 && <div className="empty flat">No events match.</div>}
      </div>
    </div>
  );
}
