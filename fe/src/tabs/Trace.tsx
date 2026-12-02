import { useMemo, useState } from "react";
import type { TraceEvent } from "../lib/types";

export function Trace({ events }: { events: TraceEvent[] }) {
  const [type, setType] = useState("all");
  const [agent, setAgent] = useState("all");
  const [open, setOpen] = useState<number | null>(null);

  const types = useMemo(() => Array.from(new Set(events.map((e) => e.type))).sort(), [events]);
  const agents = useMemo(() => Array.from(new Set(events.map((e) => e.agent).filter(Boolean))), [events]);
  const rows = events.filter((e) => (type === "all" || e.type === type) && (agent === "all" || e.agent === agent));

  return (
    <div>
      <div className="toolbar">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All events</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={agent} onChange={(e) => setAgent(e.target.value)}>
          <option value="all">All agents</option>
          {agents.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <span className="muted small">{rows.length} events</span>
      </div>
      <div className="table-card trace">
        {rows.map((e) => (
          <div key={e.seq} className={`trace-row ${open === e.seq ? "open" : ""}`} onClick={() => setOpen(open === e.seq ? null : e.seq)}>
            <span className="tr-t mono">{e.t.toFixed(1)}s</span>
            <span className={`tr-type mono ev-${e.type}`}>{e.type}</span>
            <span className="tr-agent mono">{e.agent}</span>
            <span className="tr-detail mono">{e.detail}</span>
            {open === e.seq && Object.keys(e.data).length > 0 && (
              <pre className="tr-data">{JSON.stringify(e.data, null, 2)}</pre>
            )}
          </div>
        ))}
        {rows.length === 0 && <div className="muted center pad">No events yet.</div>}
      </div>
    </div>
  );
}
