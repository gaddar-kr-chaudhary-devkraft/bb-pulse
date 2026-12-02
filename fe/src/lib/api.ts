import type { Effort, RunDetail, RunSummary } from "./types";

const BASE = (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_BASE ?? "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      msg = body.detail ? JSON.stringify(body.detail) : msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listRuns: () => req<RunSummary[]>("/api/runs"),
  getRun: (id: string) => req<RunDetail>(`/api/runs/${encodeURIComponent(id)}`),
  createRun: (query: string, effort: Effort) =>
    req<RunDetail>("/api/runs", { method: "POST", body: JSON.stringify({ query, effort }) }),
  getReport: (id: string) => req<{ id: string; markdown: string }>(`/api/runs/${encodeURIComponent(id)}/report`),
  cancelRun: (id: string) => req<{ cancelled: boolean }>(`/api/runs/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  evaluate: (id: string) => req<RunDetail>(`/api/runs/${encodeURIComponent(id)}/evaluate`, { method: "POST" }),
  deleteRun: (id: string) => req<{ deleted: boolean }>(`/api/runs/${encodeURIComponent(id)}`, { method: "DELETE" }),
  streamUrl: (id: string, after: number) => `${BASE}/api/runs/${encodeURIComponent(id)}/stream?after=${after}`,
};
