export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function fmtDuration(s: number | null | undefined): string {
  if (s == null || isNaN(s)) return "–";
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}m ${r}s`;
}

export function shortUrl(u: string): string {
  try {
    const url = new URL(u);
    return (url.hostname.replace(/^www\./, "") + url.pathname).replace(/\/$/, "");
  } catch {
    return u;
  }
}

export const CATEGORY_META: Record<string, { label: string; color: string; bg: string }> = {
  market_vendor: { label: "Market & Vendor", color: "#d97706", bg: "#fef3c7" },
  technical: { label: "Technical", color: "#2563eb", bg: "#dbeafe" },
  metrics_eval: { label: "Metrics & Eval", color: "#7c3aed", bg: "#ede9fe" },
  practitioner: { label: "Practitioner", color: "#059669", bg: "#d1fae5" },
  academic: { label: "Academic", color: "#0891b2", bg: "#cffafe" },
  risk_governance: { label: "Risk & Governance", color: "#e11d48", bg: "#ffe4e6" },
  pricing: { label: "Pricing", color: "#ca8a04", bg: "#fef9c3" },
  news: { label: "News", color: "#4f46e5", bg: "#e0e7ff" },
  regulatory: { label: "Regulatory", color: "#be123c", bg: "#ffe4e6" },
  general: { label: "General", color: "#475569", bg: "#e2e8f0" },
};

export function categoryMeta(c: string) {
  return CATEGORY_META[c] ?? CATEGORY_META.general;
}
