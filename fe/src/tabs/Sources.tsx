import { useMemo, useState } from "react";
import type { RunDetail } from "../lib/types";

type Filter = "all" | "cited" | "read";

export function Sources({ run }: { run: RunDetail }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    let list = run.sources;
    if (filter === "cited") list = list.filter((s) => s.cited);
    if (filter === "read") list = list.filter((s) => s.read_in_full);
    if (q.trim()) {
      const needle = q.toLowerCase();
      list = list.filter((s) => (s.title + s.url + s.snippet).toLowerCase().includes(needle));
    }
    return [...list].sort((a, b) => (a.citation_number ?? 1e9) - (b.citation_number ?? 1e9));
  }, [run.sources, filter, q]);

  return (
    <div>
      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="all">All sources ({run.sources.length})</option>
          <option value="cited">Cited ({run.sources.filter((s) => s.cited).length})</option>
          <option value="read">Read in full ({run.sources.filter((s) => s.read_in_full).length})</option>
        </select>
        <input className="search-input" placeholder="Filter by title, URL or snippet…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="table-card">
        <table className="sources-table">
          <thead>
            <tr>
              <th>Ref</th>
              <th>Source</th>
              <th>Found by</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td className="mono">
                  {s.citation_number != null ? <b>[{s.citation_number}]</b> : <span className="muted">{s.id}</span>}
                </td>
                <td>
                  <a href={s.url} target="_blank" rel="noreferrer" className="src-title">
                    {s.title || s.url}
                  </a>
                  <div className="src-domain">{s.domain}</div>
                  {s.snippet && <div className="src-snippet">{s.snippet}</div>}
                </td>
                <td className="mono small">{s.found_by.map((a) => a.replace(/^sub:/, "")).join(", ")}</td>
                <td>
                  <div className="src-flags">
                    {s.cited && <span className="flag flag-cited">cited</span>}
                    {s.read_in_full && <span className="flag flag-read">read</span>}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="muted center">
                  No sources.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
