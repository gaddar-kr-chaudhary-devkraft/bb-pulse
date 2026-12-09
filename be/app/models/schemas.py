"""Domain models (the M in MVC) for research runs."""
from __future__ import annotations

from enum import Enum
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class Effort(str, Enum):
    auto = "auto"
    low = "low"
    medium = "medium"
    high = "high"


class RunStatus(str, Enum):
    queued = "queued"
    running = "running"
    complete = "complete"
    failed = "failed"
    interrupted = "interrupted"


class Phase(str, Enum):
    plan = "plan"
    research = "research"
    synthesis = "synthesis"
    citations = "citations"
    report = "report"
    done = "done"


PHASE_ORDER = [Phase.plan, Phase.research, Phase.synthesis, Phase.citations, Phase.report, Phase.done]


class Event(BaseModel):
    seq: int
    t: float                      # seconds since run start
    ts: float                     # epoch seconds
    type: str                     # run_start, agent_start, llm_call, thought, tool_call, ...
    agent: str = ""               # "lead", "sub:<task_id>", "citation", "judge"
    detail: str = ""
    data: dict[str, Any] = Field(default_factory=dict)


class ToolCallRecord(BaseModel):
    id: str
    kind: Literal["search", "fetch", "kb"]
    label: str
    status: Literal["running", "ok", "error"] = "running"
    started_t: float = 0.0
    duration_s: Optional[float] = None
    results: Optional[int] = None
    error: Optional[str] = None


class Finding(BaseModel):
    claim: str
    source_ids: list[str] = Field(default_factory=list)
    confidence: str = "medium"


class SubagentState(BaseModel):
    task_id: str
    category: str = "general"
    objective: str
    output_format: str = ""
    tool_guidance: str = ""
    boundaries: str = ""
    wiki_pages: list[str] = Field(default_factory=list)      # pages the lead assigned as context
    wiki_context: list[str] = Field(default_factory=list)    # source ids of the passages handed over up front
    batch: int = 1
    max_tool_calls: int = 10
    budget_used: Optional[int] = None    # calls charged to the budget (failed fetches can be refunded)
    refunded: int = 0                    # failed calls given back to the budget
    free_repeats: int = 0                # repeated / reworded searches answered from earlier results, not charged
    blocked_site_searches: int = 0       # site:X searches refused after the per-site limit, not charged
    status: Literal["queued", "running", "done", "budget_reached", "failed"] = "queued"
    tool_calls: list[ToolCallRecord] = Field(default_factory=list)
    summary: str = ""
    findings: list[Finding] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)
    tokens_in: int = 0
    tokens_out: int = 0
    llm_calls: int = 0
    started_t: Optional[float] = None
    ended_t: Optional[float] = None
    error: Optional[str] = None


class Source(BaseModel):
    id: str                       # S1, S2, ...
    url: str
    title: str = ""
    snippet: str = ""
    domain: str = ""
    found_by: list[str] = Field(default_factory=list)
    read_in_full: bool = False
    cited: bool = False
    citation_number: Optional[int] = None


class Plan(BaseModel):
    query_type: str
    rationale: str = ""
    approach: str = ""
    planned_subagents: int = 1
    subtasks: list[str] = Field(default_factory=list)


class Evaluation(BaseModel):
    scores: dict[str, float] = Field(default_factory=dict)
    overall: float = 0.0
    passed: bool = False
    notes: str = ""
    reference_match: Optional[float] = None          # only when a reference answer was supplied
    facts: dict[str, bool] = Field(default_factory=dict)  # required fact -> covered?
    fact_recall: Optional[float] = None


class Run(BaseModel):
    id: str
    query: str
    effort: Effort = Effort.auto
    status: RunStatus = RunStatus.queued
    phase: Phase = Phase.plan
    query_type: Optional[str] = None

    lead_model: str
    worker_model: str
    search_provider: str

    # Optional knowledge base attached as context
    knowledge_base_id: Optional[str] = None
    knowledge_base_name: Optional[str] = None
    use_web: bool = True

    origin: str = "user"                 # "user" | "eval"
    eval_run_id: Optional[str] = None

    created_at: float
    started_at: Optional[float] = None
    ended_at: Optional[float] = None

    plan: Optional[Plan] = None
    subagents: list[SubagentState] = Field(default_factory=list)
    batches: int = 0
    sources: list[Source] = Field(default_factory=list)

    report: Optional[str] = None
    citations_count: int = 0
    cited_sources: int = 0

    tokens_in: int = 0
    tokens_out: int = 0
    llm_calls: int = 0
    tool_calls: int = 0
    errors_recovered: int = 0
    event_count: int = 0

    error: Optional[str] = None
    evaluation: Optional[Evaluation] = None
