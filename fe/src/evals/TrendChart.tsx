import { useCallback, useEffect, useMemo, useState } from "react";
import type { EvalRunBrief } from "../lib/types";

/**
 * Score trend across eval runs of one suite. Both measures are 0–100%, so they share one axis.
 * Series colours come from --series-1 / --series-2 (validated for CVD separation in light & dark).
 */
const SERIES = [
  { key: "avg_overall", label: "Avg score", color: "var(--series-1)" },
  { key: "pass_rate", label: "Pass rate", color: "var(--series-2)" },
] as const;

const H = 220;
const PAD = { t: 14, r: 86, b: 30, l: 40 };

function useWidth() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [useCallback((n: HTMLDivElement | null) => setEl(n), []), w] as const;
}

export function TrendChart({ runs, onOpen }: { runs: EvalRunBrief[]; onOpen: (id: string) => void }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(
    () => runs.filter((r) => r.status === "complete" && r.summary.completed > 0).sort((a, b) => a.created_at - b.created_at).slice(-20),
    [runs],
  );
  if (data.length === 0) return <div className="empty flat small">Complete an eval run to see the score trend.</div>;

  const iw = width - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => PAD.t + (1 - v) * ih;
  const val = (r: EvalRunBrief, k: (typeof SERIES)[number]["key"]) => r.summary[k];

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left + PAD.l;
    let best = 0;
    data.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setHover(best);
  };

  const last = data.length - 1;
  // Direct labels at the line ends; nudge apart if they would collide.
  const ends = SERIES.map((s) => ({ s, v: val(data[last], s.key) ?? 0 }));
  const ly = ends.map((e) => y(e.v));
  if (Math.abs(ly[0] - ly[1]) < 14) {
    const mid = (ly[0] + ly[1]) / 2;
    const up = ly[0] <= ly[1] ? 0 : 1;
    ly[up] = mid - 7;
    ly[1 - up] = mid + 7;
  }

  const h = hover !== null ? data[hover] : null;
  return (
    <div className="trend" ref={ref}>
      <div className="trend-legend">
        {SERIES.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        <span className="muted small">last {data.length} completed run{data.length > 1 ? "s" : ""}</span>
      </div>
      <svg width={width} height={H} role="img" aria-label="Average score and pass rate across eval runs">
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <g key={g}>
            <line x1={PAD.l} x2={PAD.l + iw} y1={y(g)} y2={y(g)} className="trend-grid" />
            <text x={PAD.l - 8} y={y(g) + 4} className="trend-axis" textAnchor="end">
              {g * 100}%
            </text>
          </g>
        ))}
        {data.map((r, i) => (
          (data.length <= 8 || i % Math.ceil(data.length / 8) === 0 || i === last) && (
            <text key={r.id} x={x(i)} y={H - 8} className="trend-axis" textAnchor="middle">
              #{runs.length - runs.indexOf(r)}
            </text>
          )
        ))}
        {h && <line x1={x(hover!)} x2={x(hover!)} y1={PAD.t} y2={PAD.t + ih} className="trend-cross" />}
        {SERIES.map((s) => {
          const pts = data.map((r, i) => [x(i), y(val(r, s.key) ?? 0)] as const);
          return (
            <g key={s.key}>
              {pts.length > 1 && (
                <path d={pts.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              )}
              {pts.map(([px, py], i) => (
                <circle key={i} cx={px} cy={py} r={hover === i || i === last ? 4.5 : 3} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
              ))}
            </g>
          );
        })}
        {ends.map((e, i) => (
          <text key={e.s.key} x={x(last) + 10} y={ly[i] + 4} className="trend-end">
            {e.s.label} {Math.round(e.v * 100)}%
          </text>
        ))}
        <rect
          x={PAD.l}
          y={PAD.t}
          width={iw}
          height={ih}
          fill="transparent"
          style={{ cursor: "pointer" }}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onClick={() => hover !== null && onOpen(data[hover].id)}
        />
      </svg>
      {h && (
        <div className="trend-tip" style={{ left: Math.min(Math.max(x(hover!), 90), width - 90), top: 8 }}>
          <div className="trend-tip-title">{h.label || new Date(h.created_at * 1000).toLocaleString()}</div>
          {SERIES.map((s) => (
            <div key={s.key} className="trend-tip-row">
              <i style={{ background: s.color }} />
              <span>{s.label}</span>
              <b>{Math.round((val(h, s.key) ?? 0) * 100)}%</b>
            </div>
          ))}
          <div className="trend-tip-foot">
            {h.summary.completed}/{h.summary.cases} cases · click to open
          </div>
        </div>
      )}
    </div>
  );
}
