import type { CSSProperties, ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  search: (<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  file: (<><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>),
  sparkles: (<><path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" /></>),
  users: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></>),
  wrench: (<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />),
  globe: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
  coins: (<><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></>),
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  quote: (<path d="M6 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6" />),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  moon: (<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />),
  refresh: (<><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>),
  layers: (<><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></>),
  report: (<><path d="M5 4h14v16H5z" /><path d="M9 8h6M9 12h6M9 16h3" /></>),
  activity: (<path d="M3 12h4l3-8 4 16 3-8h4" />),
  book: (<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" />),
  terminal: (<><rect x="2.5" y="4" width="19" height="16" rx="2.5" /><path d="m7 9 3 3-3 3M12.5 15H17" /></>),
  target: (<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>),
  link: (<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />),
  download: (<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />),
  copy: (<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>),
  trash: (<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />),
  check: (<path d="m5 12 5 5 9-10" />),
  x: (<path d="M6 6l12 12M18 6 6 18" />),
  stop: (<rect x="6" y="6" width="12" height="12" rx="2" />),
  chevron: (<path d="m6 9 6 6 6-6" />),
  alert: (<><path d="M12 3 2 21h20z" /><path d="M12 10v5M12 18h.01" /></>),
  gauge: (<><path d="M12 14l4-4" /><path d="M3.5 18a9 9 0 1 1 17 0" /></>),
  plus: (<path d="M12 5v14M5 12h14" />),
  bolt: (<path d="M13 2 4 14h7l-1 8 9-12h-7z" />),
  arrow: (<path d="M5 12h14M13 6l6 6-6 6" />),
};

export function Icon({ name, size = 16, style, className }: { name: keyof typeof PATHS | string; size?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
      aria-hidden
    >
      {PATHS[name] ?? PATHS.sparkles}
    </svg>
  );
}

export function PlayIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden>
      <path d="M3 1.5 10.5 6 3 10.5z" fill="currentColor" />
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="logo">
      <defs>
        <linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="0.55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#d946ef" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#lg-a)" />
      <path d="M20 12 L12 26 M20 12 L28 26 M12 27 H28" stroke="rgba(255,255,255,.55)" strokeWidth="1.6" />
      <circle cx="20" cy="11.5" r="4" fill="#fff" />
      <circle cx="11.5" cy="27" r="3.2" fill="#fff" fillOpacity=".92" />
      <circle cx="28.5" cy="27" r="3.2" fill="#fff" fillOpacity=".92" />
    </svg>
  );
}

/** Small square badge used for tool-call rows. */
export function ToolBadge({ kind, error }: { kind: "search" | "fetch" | "kb"; error?: boolean }) {
  const cls = error ? "is-error" : kind === "search" ? "is-search" : kind === "kb" ? "is-kb" : "is-fetch";
  const icon = error ? "alert" : kind === "search" ? "search" : kind === "kb" ? "book" : "file";
  return (
    <span className={`tool-badge ${cls}`} title={kind === "kb" ? "Knowledge base search" : kind === "search" ? "Web search" : "Fetch page"}>
      <Icon name={icon} size={11} />
    </span>
  );
}
