import { useMemo, useState } from "react";
import type { RunDetail } from "../lib/types";
import { Icon } from "../components/Icons";

type Filter = "all" | "cited" | "read";

const AVATAR_COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#ef4444"];
function avatarColor(domain: string) {
  let h = 0;
  for (const ch of domain) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/** "docs.langchain.com" → "L", "developers.openai.com" → "O" */
function siteInitial(domain: string) {
  const parts = domain.split(".").filter(Boolean);
  const site = parts.length >= 2 ? parts[parts.length - 2] : parts[0] ?? "?";
  return (site.length <= 3 && parts.length >= 3 ? parts[parts.length - 3] : site)[0]?.toUpperCase() ?? "?";
}

export function Sources({ run }: { run: RunDetail }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const cited = run.sources.filter((s) => s.cited).length;
  const read = run.sources.filter((s) => s.read_in_full).length;

  const domains = useMemo(() => {
    const m = new Map<string, { n: number; cited: number }>();
    for (const s of run.sources) {
      const d = m.get(s.domain) ?? { n: 0, cited: 0 };
      d.n += 1;
      if (s.cited) d.cited += 1;
      m.set(s.domain, d);
    }
    return [...m.entries()].sort((a, b) => b[1].cited - a[1].cited || b[1].n - a[1].n).slice(0, 8);
  }, [run.sources]);
  const maxN = Math.max(1, ...domains.map(([, d]) => d.n));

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
    <div className="sources">
      <div className="sources-top">
        <div className="card src-summary">
          <div className="src-kpi">
            <b>{run.sources.length}</b>
            <span>discovered</span>
          </div>
          <div className="src-kpi">
            <b>{read}</b>
            <span>read in full</span>
          </div>
          <div className="src-kpi accent">
            <b>{cited}</b>
            <span>cited in report</span>
          </div>
        </div>
        <div className="card domains">
          <div className="section-title">Top domains</div>
          {domains.map(([d, v]) => (
            <div key={d} className="domain-row">
              <span className="domain-name">{d}</span>
              <div className="domain-bar">
                <div className="domain-all" style={{ width: `${(v.n / maxN) * 100}%` }} />
                <div className="domain-cited" style={{ width: `${(v.cited / maxN) * 100}%` }} />
              </div>
              <span className="domain-n">
                {v.cited}/{v.n}
              </span>
            </div>
          ))}
          {domains.length > 0 && (
            <div className="legend">
              <span><i className="lg-cited" /> cited</span>
              <span><i className="lg-all" /> found</span>
            </div>
          )}
        </div>
      </div>

      <div className="toolbar">
        <div className="seg">
          {(["all", "cited", "read"] as Filter[]).map((f) => (
            <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
              {f === "all" ? `All · ${run.sources.length}` : f === "cited" ? `Cited · ${cited}` : `Read · ${read}`}
            </button>
          ))}
        </div>
        <div className="search">
          <Icon name="search" size={14} />
          <input placeholder="Filter by title, URL or snippet…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="card src-list">
        {rows.map((s) => (
          <div key={s.id} className="src-row">
            {s.domain.startsWith("kb ·") ? (
              <span className="src-avatar is-kb" title="Knowledge base">
                <Icon name="book" size={16} />
              </span>
            ) : (
              <span className="src-avatar" style={{ background: avatarColor(s.domain.split(".").slice(-2).join(".")) }}>
                {siteInitial(s.domain)}
              </span>
            )}
            <div className="src-body">
              <a href={s.url} target="_blank" rel="noreferrer" className="src-title">
                {s.title || s.url}
              </a>
              <div className="src-meta">
                <span>{s.domain}</span>
                <span className="sep">·</span>
                <span className="mono">{s.found_by.map((a) => a.replace(/^sub:/, "")).join(", ") || "—"}</span>
              </div>
              {s.snippet && <p className="src-snippet">{s.snippet}</p>}
            </div>
            <div className="src-flags">
              {s.citation_number != null && <span className="flag flag-cited">[{s.citation_number}]</span>}
              {s.read_in_full && <span className="flag flag-read">read</span>}
              <span className="flag flag-id mono">{s.id}</span>
            </div>
          </div>
        ))}
        {rows.length === 0 && <div className="empty flat">No sources match.</div>}
      </div>
    </div>
  );
}
