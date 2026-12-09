import type {
  Effort,
  EvalCaseInput,
  EvalRunBrief,
  EvalRunView,
  EvalSuite,
  KBHit,
  KBUploadResult,
  KnowledgeBase,
  RunDetail,
  RunSummary,
} from "./types";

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
  createRun: (query: string, effort: Effort, knowledgeBaseId: string | null = null, useWeb = true) =>
    req<RunDetail>("/api/runs", {
      method: "POST",
      body: JSON.stringify({ query, effort, knowledge_base_id: knowledgeBaseId, use_web: useWeb }),
    }),
  getReport: (id: string) => req<{ id: string; markdown: string }>(`/api/runs/${encodeURIComponent(id)}/report`),
  cancelRun: (id: string) => req<{ cancelled: boolean }>(`/api/runs/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
  evaluate: (id: string) => req<RunDetail>(`/api/runs/${encodeURIComponent(id)}/evaluate`, { method: "POST" }),
  deleteRun: (id: string) => req<{ deleted: boolean }>(`/api/runs/${encodeURIComponent(id)}`, { method: "DELETE" }),
  getSubagentContext: (id: string, taskId: string) =>
    req<SubagentContext>(`/api/runs/${encodeURIComponent(id)}/subagents/${encodeURIComponent(taskId)}/context`),
  streamUrl: (id: string, after: number) => `${BASE}/api/runs/${encodeURIComponent(id)}/stream?after=${after}`,
};

export interface AppConfig {
  lead_model: string;
  worker_model: string;
  citation_model: string;
  search_provider: string;
}
export const getConfig = () => req<AppConfig>("/api/config");

const kbPath = (id: string) => `/api/kb/${encodeURIComponent(id)}`;

export const kbApi = {
  list: () => req<KnowledgeBase[]>("/api/kb"),
  create: (name: string, description: string) =>
    req<KnowledgeBase>("/api/kb", { method: "POST", body: JSON.stringify({ name, description }) }),
  remove: (id: string) => req<{ deleted: boolean }>(kbPath(id), { method: "DELETE" }),
  addText: (id: string, title: string, text: string) =>
    req<KBUploadResult>(`${kbPath(id)}/text`, { method: "POST", body: JSON.stringify({ title, text }) }),
  removeDoc: (id: string, docId: string) =>
    req<KnowledgeBase>(`${kbPath(id)}/documents/${encodeURIComponent(docId)}`, { method: "DELETE" }),
  search: (id: string, query: string) =>
    req<{ query: string; hits: KBHit[] }>(`${kbPath(id)}/search`, { method: "POST", body: JSON.stringify({ query, k: 5 }) }),
  /** Multipart upload — must not set a JSON content-type. */
  upload: async (id: string, files: File[]): Promise<KBUploadResult> => {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    const res = await fetch(`${BASE}${kbPath(id)}/documents`, { method: "POST", body: form });
    if (!res.ok) {
      let msg = `${res.status} ${res.statusText}`;
      try {
        const b = await res.json();
        msg = b.detail ? JSON.stringify(b.detail) : msg;
      } catch {
        /* ignore */
      }
      throw new Error(msg);
    }
    return res.json();
  },
};

const evPath = (p: string) => `/api/evals${p}`;
const enc = encodeURIComponent;

export const evalApi = {
  suites: () => req<EvalSuite[]>(evPath("/suites")),
  suite: (id: string) => req<EvalSuite>(evPath(`/suites/${enc(id)}`)),
  createSuite: (name: string, description: string) =>
    req<EvalSuite>(evPath("/suites"), { method: "POST", body: JSON.stringify({ name, description }) }),
  createStarter: () => req<EvalSuite>(evPath("/suites/starter"), { method: "POST" }),
  updateSuite: (id: string, patch: { name?: string; description?: string }) =>
    req<EvalSuite>(evPath(`/suites/${enc(id)}`), { method: "PATCH", body: JSON.stringify(patch) }),
  deleteSuite: (id: string) => req<{ deleted: boolean }>(evPath(`/suites/${enc(id)}`), { method: "DELETE" }),
  addCase: (id: string, c: EvalCaseInput) =>
    req<EvalSuite>(evPath(`/suites/${enc(id)}/cases`), { method: "POST", body: JSON.stringify(c) }),
  updateCase: (id: string, caseId: string, c: EvalCaseInput) =>
    req<EvalSuite>(evPath(`/suites/${enc(id)}/cases/${enc(caseId)}`), { method: "PUT", body: JSON.stringify(c) }),
  deleteCase: (id: string, caseId: string) =>
    req<EvalSuite>(evPath(`/suites/${enc(id)}/cases/${enc(caseId)}`), { method: "DELETE" }),
  start: (id: string, opts: { label?: string; concurrency?: number; effort_override?: Effort | null; case_ids?: string[] | null }) =>
    req<EvalRunView>(evPath(`/suites/${enc(id)}/run`), { method: "POST", body: JSON.stringify(opts) }),
  runs: (suiteId?: string) => req<EvalRunBrief[]>(evPath(`/runs${suiteId ? `?suite_id=${enc(suiteId)}` : ""}`)),
  run: (id: string) => req<EvalRunView>(evPath(`/runs/${enc(id)}`)),
  cancel: (id: string) => req<{ cancelled: boolean }>(evPath(`/runs/${enc(id)}/cancel`), { method: "POST" }),
  deleteRun: (id: string) => req<{ deleted: boolean }>(evPath(`/runs/${enc(id)}`), { method: "DELETE" }),
};

export interface ContextMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: { id: string; type: string; function: { name: string; arguments: string } }[];
}

export interface SubagentContext {
  task_id: string;
  model: string;
  status: string;
  final: boolean;
  reconstructed?: boolean;
  used: number;
  max_tool_calls: number;
  tools: string[];
  messages: ContextMessage[];
}
