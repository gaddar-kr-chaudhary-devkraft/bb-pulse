export type Effort = "auto" | "low" | "medium" | "high";

export interface ToolCallRecord {
  id: string;
  kind: "search" | "fetch" | "kb";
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
  wiki_pages?: string[];
  wiki_context?: string[];
  batch: number;
  max_tool_calls: number;
  budget_used?: number | null;
  refunded?: number;
  free_repeats?: number;
  blocked_site_searches?: number;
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
  reference_match?: number | null;
  facts?: Record<string, boolean>;
  fact_recall?: number | null;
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
  knowledge_base_id: string | null;
  knowledge_base_name: string | null;
  use_web: boolean;
  created_at: number;
  started_at: number | null;
  ended_at: number | null;
  plan: Plan | null;
  subagents: Subagent[];
  sources: Source[];
  report_ready: boolean;
  error: string | null;
  evaluation: Evaluation | null;
  origin?: "user" | "eval";
  eval_run_id?: string | null;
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

export interface KBDocument {
  id: string;
  name: string;
  kind: string;
  chars: number;
  chunks: number;
  created_at: number;
}

export interface KnowledgeBase {
  id: string;
  name: string;
  description: string;
  created_at: number;
  updated_at: number;
  documents: KBDocument[];
  document_count: number;
  chunk_count: number;
  char_count: number;
}

export interface KBUploadResult {
  added: KBDocument[];
  errors: { file: string; error: string }[];
  knowledge_base: KnowledgeBase;
}

export interface KBHit {
  doc_id: string;
  doc_name: string;
  chunk_index: number;
  chunk_total: number;
  score: number;
  text: string;
}

/* ---- Evals ------------------------------------------------------------ */
export interface EvalCase {
  id: string;
  query: string;
  effort: Effort;
  knowledge_base_id: string | null;
  use_web: boolean;
  reference_answer: string;
  must_include: string[];
  tags: string[];
}
export type EvalCaseInput = Omit<EvalCase, "id">;

export interface EvalSummary {
  cases: number;
  completed: number;
  errors: number;
  pass_rate: number | null;
  avg_overall: number | null;
  avg_scores: Record<string, number>;
  avg_reference_match: number | null;
  avg_fact_recall: number | null;
  total_tokens: number;
  avg_tokens: number | null;
  avg_elapsed_s: number | null;
  avg_tool_calls: number | null;
}

export type EvalRunStatus = "queued" | "running" | "complete" | "cancelled" | "failed" | "interrupted";

export interface EvalRunBrief {
  id: string;
  suite_id: string;
  suite_name: string;
  label: string;
  status: EvalRunStatus;
  lead_model: string;
  worker_model: string;
  effort_override: Effort | null;
  created_at: number;
  ended_at: number | null;
  summary: EvalSummary;
}

export interface EvalCaseResult {
  case_id: string;
  query: string;
  status: "queued" | "running" | "judging" | "done" | "error" | "cancelled";
  run_id: string | null;
  scores: Record<string, number>;
  overall: number | null;
  passed: boolean | null;
  reference_match: number | null;
  facts: Record<string, boolean>;
  fact_recall: number | null;
  notes: string;
  tokens: number;
  tool_calls: number;
  subagents: number;
  citations: number;
  elapsed_s: number | null;
  error: string | null;
}

export interface EvalRunView extends EvalRunBrief {
  concurrency: number;
  started_at: number | null;
  results: EvalCaseResult[];
  error: string | null;
  previous: EvalRunBrief | null;
}

export interface EvalSuite {
  id: string;
  name: string;
  description: string;
  created_at: number;
  updated_at: number;
  cases: EvalCase[];
  case_count: number;
  last_run: EvalRunBrief | null;
}
