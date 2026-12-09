import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RunDetail, Subagent, TraceEvent } from "../lib/types";
import { categoryMeta, fmtDuration, fmtTokens } from "../lib/format";
import { Icon, PlayIcon } from "../components/Icons";

/* ---------------------------------------------------------------------------
   Live view — an animated picture of the run, rebuilt from the event stream.
   Everything shown at time T is derived from events with t <= T, so the same
   code renders the live run and the replay of a finished one.
--------------------------------------------------------------------------- */

type ToolKind = "kb" | "search" | "fetch";
const TOOL_COLOR: Record<ToolKind, string> = { kb: "#2dd4bf", search: "#60a5fa", fetch: "#fb923c" };
const TOOL_LABEL: Record<ToolKind, string> = { kb: "Brand wiki", search: "Web search", fetch: "Web pages" };
const TOOL_ICON: Record<ToolKind, string> = { kb: "book", search: "search", fetch: "globe" };
const LEAD_COLOR = "#a78bfa";
const REPORT_COLOR = "#f472b6";
const PHASES = ["plan", "research", "synthesis", "citations", "report"] as const;
const PHASE_LABEL: Record<string, string> = {
  plan: "Plan",
  research: "Research",
  synthesis: "Synthesis",
  citations: "Citations",
  report: "Report",
};

const W = 1000;
const NODE_R = 26;

interface AgentSnap {
  id: string; // task id
  started: boolean;
  ended: boolean;
  status: string;
  used: number;
  active: Record<ToolKind, number>;
  totals: Record<ToolKind, number>;
  wiki: number;
  lastAction: string;
  errors: number;
  refunds: number;
}

interface Snap {
  phase: string;
  ended: boolean;
  batch: number;
  agents: Map<string, AgentSnap>;
  totals: Record<ToolKind, number>;
  failed: Record<ToolKind, number>;
  tokens: number;
  llmCalls: number;
  wikiPassages: number;
  leadBusy: boolean;
  recent: TraceEvent[]; // tool results that just came back (for return particles)
  feed: TraceEvent[];
}

const zero = (): Record<ToolKind, number> => ({ kb: 0, search: 0, fetch: 0 });

function snapshot(events: TraceEvent[], T: number, window: number, refundsOn: boolean): Snap {
  const agents = new Map<string, AgentSnap>();
  const totals = zero();
  const failed = zero();
  let phase = "plan";
  let ended = false;
  let batch = 0;
  let tokens = 0;
  let llmCalls = 0;
  let wikiPassages = 0;
  let leadLastStart = -1;
  let leadLastEnd = -1;
  const recent: TraceEvent[] = [];
  const feed: TraceEvent[] = [];
  const get = (agent: string) => {
    const id = agent.slice(4);
    let a = agents.get(id);
    if (!a) {
      a = { id, started: false, ended: false, status: "queued", used: 0, active: zero(), totals: zero(), wiki: 0, lastAction: "", errors: 0, refunds: 0 };
      agents.set(id, a);
    }
    return a;
  };
  for (const e of events) {
    if (e.t > T) break;
    const sub = e.agent.startsWith("sub:");
    const kind = (e.data?.kind as ToolKind) ?? "search";
    switch (e.type) {
      case "phase":
        phase = String(e.data?.phase ?? e.detail);
        break;
      case "batch_start":
        batch = Number(e.data?.batch ?? batch + 1);
        break;
      case "run_end":
        ended = true;
        break;
      case "llm_call":
        tokens += Number(e.data?.tokens_in ?? 0) + Number(e.data?.tokens_out ?? 0);
        llmCalls++;
        if (e.agent === "lead" || e.agent === "citation") leadLastEnd = e.t;
        break;
      case "agent_start":
        if (sub) {
          const a = get(e.agent);
          a.started = true;
          a.status = "running";
          a.lastAction = "Planning first queries";
        }
        break;
      case "agent_end":
        if (sub) {
          const a = get(e.agent);
          a.ended = true;
          a.status = String(e.data?.status ?? "done");
          a.active = zero();
          a.lastAction = "Returned findings to the lead";
        }
        break;
      case "wiki_context":
        if (sub) {
          const a = get(e.agent);
          const n = (e.data?.sources as string[] | undefined)?.length ?? 0;
          a.wiki = n;
          wikiPassages += n;
        }
        break;
      case "tool_start":
        if (sub && e.data?.kind) {
          const a = get(e.agent);
          a.active[kind]++;
          a.used++;
          a.totals[kind]++;
          totals[kind]++;
          a.lastAction = e.detail.replace(/^(web_search|fetch_url|search_knowledge_base)\s*/, (m) =>
            m.startsWith("web") ? "Searching: " : m.startsWith("fetch") ? "Reading: " : "Wiki: ",
          );
        } else if (e.agent === "lead") leadLastStart = e.t;
        break;
      case "tool_call":
      case "tool_error":
        if (sub && e.data?.kind) {
          const a = get(e.agent);
          a.active[kind] = Math.max(0, a.active[kind] - 1);
          if (e.type === "tool_error") {
            a.errors++;
            failed[kind]++;
            if (refundsOn && a.refunds < 4) {
              // failed calls are refunded to the budget (up to 4 per subagent)
              a.refunds++;
              a.used = Math.max(0, a.used - 1);
            }
          }
          if (e.t > T - window) recent.push(e);
        }
        break;
    }
    if (FEED_TYPES.has(e.type)) feed.push(e);
  }
  // Is the lead thinking right now? (between phase boundaries with recent LLM activity)
  const leadBusy = !ended && (phase === "plan" || phase === "synthesis" || phase === "citations" || leadLastStart > leadLastEnd);
  return { phase, ended, batch, agents, totals, failed, tokens, llmCalls, wikiPassages, leadBusy, recent, feed: feed.slice(-7).reverse() };
}

const FEED_TYPES = new Set(["phase", "plan", "batch_start", "agent_start", "wiki_context", "tool_start", "tool_error", "agent_end", "synthesis_start", "report_ready", "run_end"]);

/* ------------------------------------------------------------ page reads */

interface PageRead {
  id: string;
  url: string;
  agent: string;
  t: number;
  ok: boolean;
  reason: string;
  kind: "blocked" | "pdf" | "js" | "missing" | "network" | "other" | "ok";
}

function classify(err: string): { reason: string; kind: PageRead["kind"] } {
  const e = err.toLowerCase();
  if (/http 40[13]|http 429/.test(e)) return { reason: `Site refused access (${e.match(/http (\d+)/)?.[1]})`, kind: "blocked" };
  if (e.includes("pdf")) return { reason: "PDF file — reader not supported yet", kind: "pdf" };
  if (e.includes("little readable text")) return { reason: "No readable text (JavaScript-only page or bot wall)", kind: "js" };
  if (/http 404|http 410/.test(e)) return { reason: "Page not found (404)", kind: "missing" };
  if (e.includes("network error") || e.includes("timeout")) return { reason: "Timed out / network error", kind: "network" };
  if (/http 5\d\d/.test(e)) return { reason: `Site error (${e.match(/http (\d+)/)?.[1]})`, kind: "network" };
  return { reason: err.replace(/^fetch failed for \S+:\s*/i, "").slice(0, 120), kind: "other" };
}

function pageReads(run: RunDetail, T: number): PageRead[] {
  const out: PageRead[] = [];
  for (const s of run.subagents) {
    for (const c of s.tool_calls) {
      if (c.kind !== "fetch" || c.status === "running") continue;
      if (c.started_t + (c.duration_s ?? 0) > T) continue;
      const ok = c.status === "ok";
      const cl = ok ? { reason: "Page text received", kind: "ok" as const } : classify(c.error ?? "");
      out.push({ id: `${s.task_id}-${c.id}`, url: c.label, agent: s.task_id, t: c.started_t, ok, ...cl });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

const READ_KIND_COLOR: Record<PageRead["kind"], string> = {
  blocked: "#f87171",
  pdf: "#fbbf24",
  js: "#c084fc",
  missing: "#94a3b8",
  network: "#fb923c",
  other: "#94a3b8",
  ok: "#34d399",
};

function PagesPanel({ pages, tab, setTab, onClose }: { pages: PageRead[]; tab: "blocked" | "read"; setTab: (t: "blocked" | "read") => void; onClose: () => void }) {
  const blocked = pages.filter((p) => !p.ok);
  const read = pages.filter((p) => p.ok);
  const list = tab === "blocked" ? blocked : read;
  const byKind = blocked.reduce<Record<string, number>>((m, p) => ((m[p.reason.split(" (")[0]] = (m[p.reason.split(" (")[0]] ?? 0) + 1), m), {});
  return (
    <div className="lv-pages" onMouseDown={(e) => e.stopPropagation()}>
      <div className="lv-pages-head">
        <Icon name="globe" size={15} />
        <b>Web pages</b>
        <div className="lv-pages-tabs">
          <button className={tab === "blocked" ? "on bad" : ""} onClick={() => setTab("blocked")}>
            Blocked · {blocked.length}
          </button>
          <button className={tab === "read" ? "on good" : ""} onClick={() => setTab("read")}>
            Read · {read.length}
          </button>
        </div>
        <button className="lv-pages-x" onClick={onClose} title="Close">
          <Icon name="x" size={14} />
        </button>
      </div>
      {tab === "blocked" && blocked.length > 0 && (
        <div className="lv-pages-sum">
          {Object.entries(byKind).map(([k, n]) => (
            <span key={k}>
              {n} × {k}
            </span>
          ))}
        </div>
      )}
      <div className="lv-pages-list">
        {list.map((p) => (
          <a key={p.id} className="lv-page" href={p.url} target="_blank" rel="noreferrer" title={p.url}>
            <span className="lv-page-reason" style={{ "--c": READ_KIND_COLOR[p.kind] } as React.CSSProperties}>
              {p.reason}
            </span>
            <span className="lv-page-url">{p.url.replace(/^https?:\/\/(www\.)?/, "")}</span>
            <span className="lv-page-meta">
              {p.agent} · {fmtDuration(p.t)}
            </span>
          </a>
        ))}
        {!list.length && <div className="lv-feed-empty">{tab === "blocked" ? "No blocked pages." : "No pages read in full yet."}</div>}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- geometry */

interface Pt {
  x: number;
  y: number;
}

function curve(a: Pt, b: Pt): [Pt, Pt, Pt, Pt] {
  const dx = (b.x - a.x) * 0.5;
  return [a, { x: a.x + dx, y: a.y }, { x: b.x - dx, y: b.y }, b];
}

function bez([p0, p1, p2, p3]: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

const pathD = ([a, c1, c2, b]: [Pt, Pt, Pt, Pt]) => `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`;

interface Layout {
  H: number;
  query: Pt;
  lead: Pt;
  report: Pt;
  subs: Map<string, Pt>;
  tools: Partial<Record<ToolKind, Pt>>;
}

function layout(subIds: string[], tools: ToolKind[]): Layout {
  const n = subIds.length;
  // Up to 4 subagents: one column. More: a zig-zag between two columns so labels never collide.
  const zig = n > 4;
  const gap = zig ? 66 : 104;
  const H = Math.max(480, 130 + Math.max(0, n - 1) * gap + 60);
  const subs = new Map<string, Pt>();
  subIds.forEach((id, i) => {
    const y = H / 2 + (i - (n - 1) / 2) * gap - 8;
    subs.set(id, { x: zig ? (i % 2 ? 610 : 470) : 540, y });
  });
  const t: Partial<Record<ToolKind, Pt>> = {};
  const tgap = Math.min(150, (H - 120) / Math.max(1, tools.length));
  tools.forEach((k, i) => (t[k] = { x: 885, y: H / 2 + (i - (tools.length - 1) / 2) * tgap - 10 }));
  return { H, query: { x: 90, y: H * 0.24 }, lead: { x: 255, y: H / 2 - 10 }, report: { x: 90, y: H * 0.78 }, subs, tools: t };
}

/* --------------------------------------------------------------- particles */

interface Flow {
  key: string;
  curve: [Pt, Pt, Pt, Pt];
  color: string;
  count: number;
  speed: number; // seconds per trip
  reverse?: boolean;
}

interface Burst {
  key: string;
  curve: [Pt, Pt, Pt, Pt];
  color: string;
}

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(color: string): HTMLCanvasElement {
  let c = sprites.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grd.addColorStop(0, "#ffffff");
  grd.addColorStop(0.18, color);
  grd.addColorStop(0.45, color + "66");
  grd.addColorStop(1, color + "00");
  g.fillStyle = grd;
  g.fillRect(0, 0, 48, 48);
  sprites.set(color, c);
  return c;
}

function ParticleCanvas({ flows, bursts, H, scale }: { flows: Flow[]; bursts: Burst[]; H: number; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const flowsRef = useRef(flows);
  const burstStart = useRef(new Map<string, { b: Burst; t0: number }>());
  flowsRef.current = flows;

  useEffect(() => {
    const now = performance.now();
    const live = burstStart.current;
    for (const b of bursts) if (!live.has(b.key)) live.set(b.key, { b, t0: now });
  }, [bursts]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d")!;
    let raf = 0;
    const draw = (now: number) => {
      const dpr = window.devicePixelRatio || 1;
      const k = scale * dpr;
      if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) {
        cv.width = Math.round(W * k);
        cv.height = Math.round(H * k);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      const s = now / 1000;
      for (const f of flowsRef.current) {
        const img = sprite(f.color);
        for (let i = 0; i < f.count; i++) {
          let t = (s / f.speed + i / f.count) % 1;
          if (f.reverse) t = 1 - t;
          for (let j = 0; j < 5; j++) {
            const tt = f.reverse ? t + j * 0.018 : t - j * 0.018;
            if (tt < 0 || tt > 1) continue;
            const p = bez(f.curve, tt);
            const size = (j === 0 ? 16 : 11 - j * 1.6) * (0.75 + 0.25 * Math.sin(Math.PI * t));
            ctx.globalAlpha = (j === 0 ? 1 : 0.55 - j * 0.1) * Math.min(1, Math.sin(Math.PI * t) * 3);
            ctx.drawImage(img, p.x - size / 2, p.y - size / 2, size, size);
          }
        }
      }
      // one-shot bursts: results travelling back from a tool to the subagent
      for (const [key, { b, t0 }] of burstStart.current) {
        const t = (now - t0) / 900;
        if (t >= 1) {
          burstStart.current.delete(key);
          continue;
        }
        const img = sprite(b.color);
        for (let j = 0; j < 7; j++) {
          const tt = 1 - t + j * 0.025;
          if (tt < 0 || tt > 1) continue;
          const p = bez(b.curve, tt);
          const size = j === 0 ? 20 : 13 - j * 1.4;
          ctx.globalAlpha = (j === 0 ? 1 : 0.6 - j * 0.07) * Math.min(1, (1 - t) * 4);
          ctx.drawImage(img, p.x - size / 2, p.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [H, scale]);

  return <canvas ref={ref} className="lv-canvas" style={{ width: W * scale, height: H * scale }} />;
}

/* ------------------------------------------------------------------ nodes */

function Ring({ r, pct, color, spin }: { r: number; pct: number; color: string; spin?: boolean }) {
  const c = 2 * Math.PI * r;
  return (
    <>
      <circle r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3} />
      <circle
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={`${Math.max(0.001, pct) * c} ${c}`}
        transform="rotate(-90)"
        className={spin ? "lv-ring-anim" : undefined}
        style={{ transition: "stroke-dasharray 0.6s ease" }}
      />
    </>
  );
}

const SubNode = memo(function SubNode({
  s,
  a,
  p,
  hover,
  onHover,
}: {
  s: Subagent;
  a: AgentSnap | undefined;
  p: Pt;
  hover: boolean;
  onHover: (id: string | null) => void;
}) {
  const meta = categoryMeta(s.category);
  const running = !!a?.started && !a.ended;
  const failed = a?.status === "failed";
  const done = !!a?.ended && !failed;
  const pct = (a?.used ?? 0) / Math.max(1, s.max_tool_calls);
  const label = s.task_id.length > 20 ? s.task_id.slice(0, 19) + "…" : s.task_id;
  return (
    <g
      transform={`translate(${p.x},${p.y})`}
      className={`lv-sub ${running ? "is-running" : ""} ${a?.started ? "" : "is-queued"} ${hover ? "is-hover" : ""}`}
      onMouseEnter={() => onHover(s.task_id)}
      onMouseLeave={() => onHover(null)}
      style={{ "--c": meta.color } as React.CSSProperties}
    >
      {running && <circle r={NODE_R + 10} className="lv-halo" fill={meta.color} />}
      <circle r={NODE_R} className="lv-node-body" stroke={meta.color} />
      <Ring r={NODE_R + 4} pct={pct} color={meta.color} />
      <text className="lv-initials" dy="0.35em">
        {done ? "✓" : failed ? "!" : s.task_id.slice(0, 2).toUpperCase()}
      </text>
      <text className="lv-sub-label" y={NODE_R + 18}>
        {label}
      </text>
      <text className="lv-sub-meta" y={NODE_R + 31}>
        {a?.started ? `${a.used}/${s.max_tool_calls} calls${a.wiki ? ` · ${a.wiki} wiki passages` : ""}` : "queued"}
      </text>
      {(a?.errors ?? 0) > 0 && (
        <g transform={`translate(${NODE_R - 4},${-NODE_R + 4})`}>
          <title>{`${a!.errors} tool call${a!.errors === 1 ? "" : "s"} failed (e.g. a site blocked the page fetch)`}</title>
          <circle r={8} fill="#ef4444" />
          <text className="lv-badge" dy="0.35em">
            {a!.errors}
          </text>
        </g>
      )}
    </g>
  );
});

/* ---------------------------------------------------------------- the view */

export function LiveView({ run, events }: { run: RunDetail; events: TraceEvent[] }) {
  const live = run.status === "running" || run.status === "queued";
  const endT = events.length ? events[events.length - 1].t : 0;

  // ---- clock: live follows wall time; finished runs show the end, or replay
  const [replay, setReplay] = useState<{ playing: boolean; T: number; speed: number } | null>(null);
  const [nowT, setNowT] = useState(() => (run.started_at ? Date.now() / 1000 - run.started_at : 0));
  useEffect(() => {
    if (!live) return;
    const h = window.setInterval(() => setNowT(run.started_at ? Date.now() / 1000 - run.started_at : 0), 250);
    return () => clearInterval(h);
  }, [live, run.started_at]);

  useEffect(() => {
    if (!replay?.playing) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const step = (now: number) => {
      acc += now - last;
      last = now;
      if (acc > 66) {
        const dt = (acc / 1000) * replay.speed;
        acc = 0;
        setReplay((r) => {
          if (!r) return r;
          const T = Math.min(endT, r.T + dt);
          return { ...r, T, playing: T < endT };
        });
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [replay?.playing, replay?.speed, endT]);

  const T = replay ? replay.T : live ? Math.max(nowT, endT) : endT + 1;
  const speed = replay?.speed ?? 1;
  // Runs made before refunds existed have no budget_used field: show their raw call counts.
  const refundsOn = run.subagents.some((s) => s.budget_used != null);
  const snap = useMemo(() => snapshot(events, T, 1.2 * Math.max(1, speed), refundsOn), [events, T, speed, refundsOn]);

  // ---- layout
  const tools: ToolKind[] = useMemo(
    () => [...(run.knowledge_base_id ? (["kb"] as ToolKind[]) : []), ...(run.use_web ? (["search", "fetch"] as ToolKind[]) : [])],
    [run.knowledge_base_id, run.use_web],
  );
  const visibleSubs = useMemo(
    () => run.subagents.filter((s) => (replay ? snap.agents.get(s.task_id)?.started : true)),
    [run.subagents, replay, snap.agents],
  );
  const L = useMemo(() => layout(visibleSubs.map((s) => s.task_id), tools), [visibleSubs, tools]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.max(0.4, e.contentRect.width / W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- particles
  const { flows, bursts } = useMemo(() => {
    const flows: Flow[] = [];
    const bursts: Burst[] = [];
    const phase = snap.phase;
    if (!snap.ended && phase === "plan") flows.push({ key: "q-l", curve: curve(L.query, L.lead), color: LEAD_COLOR, count: 3, speed: 1.6 });
    for (const s of visibleSubs) {
      const a = snap.agents.get(s.task_id);
      const p = L.subs.get(s.task_id);
      if (!a || !p) continue;
      const color = categoryMeta(s.category).color;
      if (a.started && !a.ended) {
        flows.push({ key: `l-${s.task_id}`, curve: curve(L.lead, p), color, count: 1, speed: 2.6 });
        for (const k of tools) {
          const tp = L.tools[k];
          if (tp && a.active[k] > 0)
            flows.push({ key: `${s.task_id}-${k}`, curve: curve(p, tp), color: TOOL_COLOR[k], count: Math.min(4, 1 + a.active[k]), speed: 1.1 });
        }
      }
      if (!snap.ended && (phase === "synthesis") && a.ended)
        flows.push({ key: `ret-${s.task_id}`, curve: curve(L.lead, p), color, count: 2, speed: 1.4, reverse: true });
    }
    if (!snap.ended && (phase === "citations" || phase === "synthesis"))
      flows.push({ key: "l-r", curve: curve(L.report, L.lead), color: REPORT_COLOR, count: phase === "citations" ? 4 : 2, speed: 1.5, reverse: true });
    for (const e of snap.recent) {
      const id = e.agent.slice(4);
      const p = L.subs.get(id);
      const k = e.data?.kind as ToolKind;
      const tp = L.tools[k];
      if (p && tp) bursts.push({ key: `${e.seq}`, curve: curve(p, tp), color: e.type === "tool_error" ? "#ef4444" : TOOL_COLOR[k] });
    }
    return { flows, bursts };
  }, [snap, visibleSubs, L, tools]);

  const [hover, setHover] = useState<string | null>(null);
  const [pagesTab, setPagesTab] = useState<"blocked" | "read" | null>(null);
  const pages = useMemo(() => pageReads(run, T), [run, T]);
  const hovered = hover ? run.subagents.find((s) => s.task_id === hover) : undefined;
  const hoveredSnap = hover ? snap.agents.get(hover) : undefined;
  const activeSubs = [...snap.agents.values()].filter((a) => a.started && !a.ended).length;
  const doneSubs = [...snap.agents.values()].filter((a) => a.ended).length;
  const phaseIdx = snap.ended ? PHASES.length : Math.max(0, PHASES.indexOf(snap.phase as (typeof PHASES)[number]));
  const leadText = snap.ended
    ? run.status === "complete"
      ? "Report delivered"
      : "Run stopped"
    : snap.phase === "plan"
      ? "Planning the research"
      : snap.phase === "research"
        ? activeSubs
          ? `Delegating · batch ${snap.batch} · ${activeSubs} working`
          : "Reviewing findings"
        : snap.phase === "synthesis"
          ? "Writing the report"
          : snap.phase === "citations"
            ? "Adding citations"
            : "Finalising";

  const startReplay = () => setReplay({ playing: true, T: 0, speed: Math.max(4, Math.round(endT / 40)) });

  return (
    <div className="lv">
      {/* HUD */}
      <div className="lv-hud">
        <div className="lv-phases">
          {PHASES.map((p, i) => (
            <span key={p} className={`lv-phase ${i < phaseIdx ? "done" : i === phaseIdx ? "cur" : ""}`}>
              <i />
              {PHASE_LABEL[p]}
            </span>
          ))}
        </div>
        <div className="lv-stats">
          <Stat icon="clock" label="Elapsed" value={fmtDuration(Math.max(0, Math.min(T, endT || T)))} />
          <Stat icon="users" label="Subagents" value={`${activeSubs} active · ${doneSubs} done`} />
          <Stat icon="wrench" label="Tool calls" value={String(snap.totals.kb + snap.totals.search + snap.totals.fetch)} />
          <Stat icon="coins" label="Tokens" value={fmtTokens(snap.tokens)} />
        </div>
      </div>

      <div className="lv-stage">
        <div className="lv-canvas-wrap" ref={wrapRef} style={{ height: L.H * scale }}>
          <svg className="lv-svg" viewBox={`0 0 ${W} ${L.H}`} width={W * scale} height={L.H * scale}>
            <defs>
              <radialGradient id="lv-lead-grad" cx="35%" cy="30%">
                <stop offset="0" stopColor="#c4b5fd" />
                <stop offset="0.55" stopColor="#7c3aed" />
                <stop offset="1" stopColor="#3b0764" />
              </radialGradient>
              <linearGradient id="lv-spin" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#818cf8" />
                <stop offset="0.5" stopColor="#d946ef" />
                <stop offset="1" stopColor="#22d3ee" />
              </linearGradient>
            </defs>

            {/* column captions */}
            <text className="lv-col" x={170} y={28}>ORCHESTRATOR</text>
            <text className="lv-col" x={visibleSubs.length > 4 ? 540 : 540} y={28}>SUBAGENTS</text>
            <text className="lv-col" x={885} y={28}>SOURCES</text>

            {/* edges */}
            <path d={pathD(curve(L.query, L.lead))} className={`lv-edge ${snap.phase === "plan" && !snap.ended ? "on" : ""}`} style={{ "--c": LEAD_COLOR } as React.CSSProperties} />
            <path d={pathD(curve(L.report, L.lead))} className={`lv-edge ${["synthesis", "citations"].includes(snap.phase) && !snap.ended ? "on" : ""}`} style={{ "--c": REPORT_COLOR } as React.CSSProperties} />
            {visibleSubs.map((s) => {
              const p = L.subs.get(s.task_id)!;
              const a = snap.agents.get(s.task_id);
              const c = categoryMeta(s.category).color;
              const on = !!a?.started && !a.ended;
              return (
                <g key={s.task_id} className={hover && hover !== s.task_id ? "lv-dim" : ""}>
                  <path d={pathD(curve(L.lead, p))} className={`lv-edge ${on ? "on" : ""}`} style={{ "--c": c } as React.CSSProperties} />
                  {tools.map((k) => {
                    const tp = L.tools[k]!;
                    const used = (a?.totals[k] ?? 0) > 0;
                    const act = (a?.active[k] ?? 0) > 0;
                    return (
                      <path
                        key={k}
                        d={pathD(curve(p, tp))}
                        className={`lv-edge thin ${used ? "used" : ""} ${act ? "on" : ""}`}
                        style={{ "--c": TOOL_COLOR[k] } as React.CSSProperties}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* query node */}
            <g transform={`translate(${L.query.x},${L.query.y})`} className="lv-io">
              <rect x={-58} y={-22} width={116} height={44} rx={14} />
              <text className="lv-io-title" y={-3}>User query</text>
              <text className="lv-io-sub" y={12}>{run.effort} effort</text>
            </g>

            {/* report node */}
            <g transform={`translate(${L.report.x},${L.report.y})`} className={`lv-io report ${snap.ended && run.status === "complete" ? "ready" : ""}`}>
              <rect x={-58} y={-22} width={116} height={44} rx={14} />
              <text className="lv-io-title" y={-3}>{snap.ended && run.status === "complete" ? "Report ready ✓" : "Report"}</text>
              <text className="lv-io-sub" y={12}>
                {snap.phase === "citations" ? "citing sources…" : snap.phase === "synthesis" ? "drafting…" : snap.ended ? `${run.stats.citations} citations` : "waiting"}
              </text>
            </g>

            {/* lead */}
            <g transform={`translate(${L.lead.x},${L.lead.y})`} className={`lv-lead ${snap.leadBusy ? "busy" : ""} ${snap.ended ? "ended" : ""}`}>
              <circle r={64} className="lv-lead-aura" />
              <circle r={50} className="lv-lead-orbit" stroke="url(#lv-spin)" />
              <circle r={40} fill="url(#lv-lead-grad)" className="lv-lead-core" />
              <g transform="translate(-13,-19)" className="lv-lead-icon">
                <Icon name="sparkles" size={26} />
              </g>
              <text className="lv-lead-name" y={20}>Lead</text>
              <text className="lv-lead-model" y={74}>{run.lead_model}</text>
              <text className="lv-lead-status" y={92}>{leadText}</text>
            </g>

            {/* subagents */}
            {visibleSubs.map((s) => (
              <SubNode key={s.task_id} s={s} a={snap.agents.get(s.task_id)} p={L.subs.get(s.task_id)!} hover={hover === s.task_id} onHover={setHover} />
            ))}

            {/* tool hubs */}
            {tools.map((k) => {
              const p = L.tools[k]!;
              const active = [...snap.agents.values()].reduce((n, a) => n + a.active[k], 0);
              return (
                <g
                  key={k}
                  transform={`translate(${p.x},${p.y})`}
                  className={`lv-tool ${active ? "on" : ""} ${k === "fetch" ? "clickable" : ""}`}
                  style={{ "--c": TOOL_COLOR[k] } as React.CSSProperties}
                  onClick={k === "fetch" ? () => setPagesTab((v) => (v ? null : "blocked")) : undefined}
                >
                  {active > 0 && <circle r={44} className="lv-tool-pulse" />}
                  <title>
                    {k === "kb"
                      ? "Brand wiki: passages the lead attached to subagent briefs, plus extra wiki searches by subagents"
                      : k === "search"
                        ? "Web search: number of search queries the subagents sent (each returns a list of results with snippets)"
                        : "Web pages: number of pages subagents tried to read in full but could not (site refused, timed out, PDF, or no readable text). Click to see the blocked and the read pages."}
                  </title>
                  <rect x={-36} y={-36} width={72} height={72} rx={20} className="lv-tool-body" />
                  <g transform="translate(-12,-21)" style={{ color: TOOL_COLOR[k] }}>
                    <Icon name={TOOL_ICON[k]} size={24} />
                  </g>
                  <text className="lv-tool-count" y={18}>
                    {k === "kb" ? snap.totals.kb + snap.wikiPassages : k === "fetch" ? snap.failed.fetch : snap.totals[k]}
                  </text>
                  <text className="lv-tool-label" y={54}>{TOOL_LABEL[k]}</text>
                  <text className="lv-tool-sub" y={68}>
                    {k === "kb"
                      ? `${snap.wikiPassages} passages attached · ${snap.totals.kb} searches`
                      : k === "search"
                        ? "queries sent"
                        : "blocked pages"}
                    {active ? ` · ${active} now` : ""}
                  </text>
                  {k === "fetch" && snap.totals.fetch > 0 && (
                    <text className="lv-tool-hint" y={83}>
                      see blocked links
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <ParticleCanvas flows={flows} bursts={bursts} H={L.H} scale={scale} />
          {pagesTab && <PagesPanel pages={pages} tab={pagesTab} setTab={setPagesTab} onClose={() => setPagesTab(null)} />}

          {hovered && (
            <div
              className="lv-tip"
              style={{
                left: Math.min((L.subs.get(hovered.task_id)?.x ?? 0) * scale + 40, W * scale - 300),
                top: (L.subs.get(hovered.task_id)?.y ?? 0) * scale - 20,
              }}
            >
              <div className="lv-tip-head" style={{ color: categoryMeta(hovered.category).color }}>
                {categoryMeta(hovered.category).label}
              </div>
              <div className="lv-tip-title">{hovered.task_id}</div>
              <p>{hovered.objective.length > 220 ? hovered.objective.slice(0, 220) + "…" : hovered.objective}</p>
              {hoveredSnap?.lastAction && (
                <div className="lv-tip-now">
                  <span className={`lv-dot ${hoveredSnap.ended ? "" : "pulse"}`} /> {hoveredSnap.lastAction.slice(0, 110)}
                </div>
              )}
              {hovered.wiki_pages && hovered.wiki_pages.length > 0 && (
                <div className="lv-tip-wiki">
                  <Icon name="book" size={11} /> {hovered.wiki_pages.join(" · ")}
                </div>
              )}
              <div className="lv-tip-stats">
                <span style={{ color: TOOL_COLOR.kb }}>wiki {hoveredSnap?.totals.kb ?? 0}</span>
                <span style={{ color: TOOL_COLOR.search }}>search {hoveredSnap?.totals.search ?? 0}</span>
                <span style={{ color: TOOL_COLOR.fetch }}>pages {hoveredSnap?.totals.fetch ?? 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* activity feed */}
        <div className="lv-feed">
          <div className="lv-feed-head">
            {live && !replay ? (
              <span className="lv-live">
                <span className="lv-dot pulse red" /> LIVE
              </span>
            ) : replay ? (
              <span className="lv-live replay">REPLAY</span>
            ) : (
              <span className="lv-live done">FINISHED</span>
            )}
            Activity
          </div>
          {snap.feed.map((e) => (
            <FeedLine key={e.seq} e={e} />
          ))}
          {!snap.feed.length && <div className="lv-feed-empty">Waiting for the first event…</div>}
        </div>
      </div>

      {/* controls */}
      {!live && endT > 0 && (
        <div className="lv-controls">
          <button
            className="lv-play"
            onClick={() => (replay ? setReplay({ ...replay, playing: !replay.playing, T: replay.T >= endT ? 0 : replay.T }) : startReplay())}
          >
            {replay?.playing ? <span className="lv-pause" /> : <PlayIcon size={12} />}
            {replay ? (replay.playing ? "Pause" : replay.T >= endT ? "Replay again" : "Resume") : "Replay this run"}
          </button>
          {replay && (
            <>
              <input
                type="range"
                min={0}
                max={endT}
                step={0.1}
                value={replay.T}
                onChange={(e) => setReplay({ ...replay, T: Number(e.target.value), playing: false })}
                className="lv-scrub"
              />
              <span className="lv-time">
                {fmtDuration(replay.T)} / {fmtDuration(endT)}
              </span>
              <select value={replay.speed} onChange={(e) => setReplay({ ...replay, speed: Number(e.target.value) })} className="lv-speed">
                {[1, 2, 5, 10, 20, 40].map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
              <button className="lv-exit" onClick={() => setReplay(null)}>
                Exit replay
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="lv-stat">
      <Icon name={icon} size={14} />
      <span>
        <small>{label}</small>
        <b>{value}</b>
      </span>
    </div>
  );
}

const FeedLine = memo(function FeedLine({ e }: { e: TraceEvent }) {
  const who = e.agent.startsWith("sub:") ? e.agent.slice(4) : e.agent || "system";
  let color = "#94a3b8";
  let text = e.detail;
  let icon = "activity";
  switch (e.type) {
    case "tool_start": {
      const k = e.data?.kind as ToolKind;
      color = TOOL_COLOR[k] ?? color;
      icon = TOOL_ICON[k] ?? "wrench";
      text = e.detail.replace(/^(web_search|fetch_url|search_knowledge_base)\s*/, "");
      break;
    }
    case "tool_error":
      color = "#f87171";
      icon = "alert";
      break;
    case "wiki_context":
      color = TOOL_COLOR.kb;
      icon = "book";
      break;
    case "agent_start":
      color = "#a5b4fc";
      icon = "users";
      text = "started · " + (e.detail.split("objective=")[1] ?? "").slice(0, 90);
      break;
    case "agent_end":
      color = "#34d399";
      icon = "check";
      text = e.detail.replace(/tokens=\d+/, "").trim();
      break;
    case "phase":
      color = LEAD_COLOR;
      icon = "layers";
      text = `phase → ${e.detail}`;
      break;
    case "report_ready":
    case "run_end":
      color = REPORT_COLOR;
      icon = "report";
      break;
    default:
      color = LEAD_COLOR;
      icon = "target";
  }
  return (
    <div className="lv-line" style={{ "--c": color } as React.CSSProperties}>
      <span className="lv-line-icon">
        <Icon name={icon} size={12} />
      </span>
      <span className="lv-line-body">
        <span className="lv-line-who">
          {who} <em>{fmtDuration(e.t)}</em>
        </span>
        <span className="lv-line-text">{text.slice(0, 140)}</span>
      </span>
    </div>
  );
});
