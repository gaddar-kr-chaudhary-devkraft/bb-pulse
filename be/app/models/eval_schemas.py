"""Domain models for evaluation suites and eval runs (the M in MVC).

Follows the article's guidance: start with a small set (~20) of real queries, judge outcomes (not paths)
with a single LLM-as-judge rubric call, and track scores across versions to catch regressions.
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

from .schemas import Effort


class EvalCase(BaseModel):
    id: str
    query: str
    effort: Effort = Effort.auto
    knowledge_base_id: Optional[str] = None
    use_web: bool = True
    reference_answer: str = ""                       # optional gold answer
    must_include: list[str] = Field(default_factory=list)   # optional required facts
    tags: list[str] = Field(default_factory=list)


class EvalSuite(BaseModel):
    id: str
    name: str
    description: str = ""
    created_at: float
    updated_at: float
    cases: list[EvalCase] = Field(default_factory=list)


class EvalCaseResult(BaseModel):
    case_id: str
    query: str
    status: Literal["queued", "running", "judging", "done", "error", "cancelled"] = "queued"
    run_id: Optional[str] = None
    scores: dict[str, float] = Field(default_factory=dict)
    overall: Optional[float] = None
    passed: Optional[bool] = None
    reference_match: Optional[float] = None
    facts: dict[str, bool] = Field(default_factory=dict)
    fact_recall: Optional[float] = None
    notes: str = ""
    tokens: int = 0
    tool_calls: int = 0
    subagents: int = 0
    citations: int = 0
    elapsed_s: Optional[float] = None
    error: Optional[str] = None


class EvalSummary(BaseModel):
    cases: int = 0
    completed: int = 0
    errors: int = 0
    pass_rate: Optional[float] = None
    avg_overall: Optional[float] = None
    avg_scores: dict[str, float] = Field(default_factory=dict)
    avg_reference_match: Optional[float] = None
    avg_fact_recall: Optional[float] = None
    total_tokens: int = 0
    avg_tokens: Optional[float] = None
    avg_elapsed_s: Optional[float] = None
    avg_tool_calls: Optional[float] = None


class EvalRun(BaseModel):
    id: str
    suite_id: str
    suite_name: str
    label: str = ""
    status: Literal["queued", "running", "complete", "cancelled", "failed", "interrupted"] = "queued"
    lead_model: str
    worker_model: str
    effort_override: Optional[Effort] = None
    concurrency: int = 2
    created_at: float
    started_at: Optional[float] = None
    ended_at: Optional[float] = None
    results: list[EvalCaseResult] = Field(default_factory=list)
    summary: EvalSummary = Field(default_factory=EvalSummary)
    error: Optional[str] = None
