type P = { size?: number; className?: string };

export const LogoIcon = ({ size = 32 }: P) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
    <rect width="32" height="32" rx="8" fill="var(--accent)" />
    <circle cx="16" cy="9" r="3" fill="#fff" />
    <circle cx="9" cy="22" r="3" fill="#fff" />
    <circle cx="23" cy="22" r="3" fill="#fff" />
    <path d="M16 12 L10 19.5 M16 12 L22 19.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const SearchIcon = ({ size = 16 }: P) => (
  <span className="ticon ticon-search" style={{ width: size, height: size }}>
    <svg width={size - 6} height={size - 6} viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.2">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5 L14 14" strokeLinecap="round" />
    </svg>
  </span>
);

export const PageIcon = ({ size = 16, error = false }: P & { error?: boolean }) => (
  <span className={`ticon ${error ? "ticon-error" : "ticon-page"}`} style={{ width: size, height: size }}>
    <svg width={size - 6} height={size - 6} viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2">
      <path d="M4 2h6l3 3v9H4z" strokeLinejoin="round" />
      <path d="M6 8h5M6 11h5" strokeLinecap="round" />
    </svg>
  </span>
);

export const CheckCircle = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
    <circle cx="10" cy="10" r="10" fill="var(--accent)" />
    <path d="M5.5 10.5 L8.5 13.5 L14.5 7" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const RefreshIcon = ({ size = 14 }: P) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
    <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" strokeLinecap="round" />
    <path d="M13.5 2.5v3h-3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PlayIcon = ({ size = 10 }: P) => (
  <svg width={size} height={size} viewBox="0 0 10 10">
    <path d="M2 1 L9 5 L2 9 Z" fill="currentColor" />
  </svg>
);
