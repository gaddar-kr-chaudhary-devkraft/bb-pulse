export type Effort = "auto" | "low" | "medium" | "high";

export interface ToolCallRecord {
  id: string;
  kind: "search" | "fetch";
  label: string;
  status: "running" | "ok" | "error";
  started_t: number;
  duration_s: number | null;
  results: number | null;
  error: string | null;
}

export interface Finding {
  claim: string;
  source_ids: string[];
  confidence: string;
}

export interface Subagent {
  task_id: string;
  category: string;
  objective: string;
  output_format: string;
  tool_guidance: string;
  boundaries: string;
  batch: number;
  max_tool_calls: number;
  status: "queued" | "running" | "done" | "budget_reached" | "failed";
  tool_calls: ToolCallRecord[];
  summary: string;
  findings: Finding[];
  gaps: string[];
  tokens_in: number;
  tokens_out: number;
  llm_calls: number;
  started_t: number | null;
  ended_t: number | null;
  error: string | null;
}

export interface Source {
  id: string;
  url: string;
  title: string;
  snippet: string;
  domain: string;
  found_by: string[];
  read_in_full: boolean;
  cited: boolean;
  citation_number: number | null;
}

export interface Plan {
  query_type: string;
  rationale: string;
  approach: string;
  planned_subagents: number;
  subtasks: string[];
}

export interface Evaluation {
  scores: Record<string, number>;
  overall: number;
  passed: boolean;
  notes: string;
}

export interface RunStats {
  subagents_total: number;
  subagents_done: number;
  batches: number;
  tool_calls: number;
  errors_recovered: number;
  sources: number;
  sources_read: number;
  tokens_in: number;
  tokens_out: number;
  tokens_total: number;
  llm_calls: number;
  elapsed_s: number;
  citations: number;
  cited_sources: number;
  coverage_pct: number;
}

export type RunStatus = "queued" | "running" | "complete" | "failed" | "interrupted";
export type Phase = "plan" | "research" | "synthesis" | "citations" | "report" | "done";

export interface RunDetail {
  id: string;
  query: string;
  status: RunStatus;
  phase: Phase;
  effort: Effort;
  query_type: string | null;
  lead_model: string;
  worker_model: string;
  search_provider: string;
  created_at: number;
  started_at: number | null;
  ended_at: number | null;
  plan: Plan | null;
  subagents: Subagent[];
  sources: Source[];
  report_ready: boolean;
  error: string | null;
  evaluation: Evaluation | null;
  event_count: number;
  stats: RunStats;
}

export interface RunSummary {
  id: string;
  query: string;
  status: RunStatus;
  query_type: string | null;
  effort: Effort;
  subagents: number;
  tokens_total: number;
  created_at: number;
}

export interface TraceEvent {
  seq: number;
  t: number;
  ts: number;
  type: string;
  agent: string;
  detail: string;
  data: Record<string, unknown>;
}
