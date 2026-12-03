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

export function relTime(epochSec: number): string {
  const d = Date.now() / 1000 - epochSec;
  if (d < 45) return "just now";
  if (d < 3600) return `${Math.round(d / 60)}m ago`;
  if (d < 86400) return `${Math.round(d / 3600)}h ago`;
  if (d < 86400 * 7) return `${Math.round(d / 86400)}d ago`;
  return new Date(epochSec * 1000).toLocaleDateString();
}

export function dayBucket(epochSec: number): "Today" | "Yesterday" | "This week" | "Earlier" {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const t = epochSec * 1000;
  if (t >= start.getTime()) return "Today";
  if (t >= start.getTime() - 86400000) return "Yesterday";
  if (t >= start.getTime() - 6 * 86400000) return "This week";
  return "Earlier";
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 80);
}
