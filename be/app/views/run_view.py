"""Views (the V in MVC): shape domain models into API response payloads."""
from __future__ import annotations

import time
from typing import Optional

from pydantic import BaseModel

from app.models.schemas import Evaluation, Event, Plan, Run, Source, SubagentState


class RunStats(BaseModel):
    subagents_total: int
    subagents_done: int
    batches: int
    tool_calls: int
    errors_recovered: int
    sources: int
    sources_read: int
    tokens_in: int
    tokens_out: int
    tokens_total: int
    llm_calls: int
    elapsed_s: float
    citations: int
    cited_sources: int
    coverage_pct: int


class RunSummaryView(BaseModel):
    id: str
    query: str
    status: str
    query_type: Optional[str]
    effort: str
    subagents: int
    tokens_total: int
    created_at: float
    origin: str = "user"


class RunDetailView(BaseModel):
    id: str
    query: str
    status: str
    phase: str
    effort: str
    query_type: Optional[str]
    lead_model: str
    worker_model: str
    search_provider: str
    knowledge_base_id: Optional[str]
    knowledge_base_name: Optional[str]
    use_web: bool
    origin: str
    eval_run_id: Optional[str]
    created_at: float
    started_at: Optional[float]
    ended_at: Optional[float]
    plan: Optional[Plan]
    subagents: list[SubagentState]
    sources: list[Source]
    report_ready: bool
    error: Optional[str]
    evaluation: Optional[Evaluation]
    event_count: int
    stats: RunStats


class ReportView(BaseModel):
    id: str
    markdown: str


class EventsView(BaseModel):
    events: list[Event]
    last_seq: int


def stats(run: Run) -> RunStats:
    end = run.ended_at or time.time()
    elapsed = (end - run.started_at) if run.started_at else 0.0
    total = len(run.sources)
    return RunStats(
        subagents_total=len(run.subagents),
        subagents_done=sum(1 for s in run.subagents if s.status in ("done", "budget_reached", "failed")),
        batches=run.batches,
        tool_calls=run.tool_calls,
        errors_recovered=run.errors_recovered,
        sources=total,
        sources_read=sum(1 for s in run.sources if s.read_in_full),
        tokens_in=run.tokens_in,
        tokens_out=run.tokens_out,
        tokens_total=run.tokens_in + run.tokens_out,
        llm_calls=run.llm_calls,
        elapsed_s=round(elapsed, 1),
        citations=run.citations_count,
        cited_sources=run.cited_sources,
        coverage_pct=round(100 * run.cited_sources / total) if total else 0,
    )


def summary(run: Run) -> RunSummaryView:
    return RunSummaryView(
        id=run.id, query=run.query, status=run.status.value, query_type=run.query_type,
        effort=run.effort.value, subagents=len(run.subagents),
        tokens_total=run.tokens_in + run.tokens_out, created_at=run.created_at, origin=run.origin,
    )


def detail(run: Run) -> RunDetailView:
    return RunDetailView(
        id=run.id, query=run.query, status=run.status.value, phase=run.phase.value,
        effort=run.effort.value, query_type=run.query_type,
        lead_model=run.lead_model, worker_model=run.worker_model, search_provider=run.search_provider,
        knowledge_base_id=run.knowledge_base_id, knowledge_base_name=run.knowledge_base_name, use_web=run.use_web,
        origin=run.origin, eval_run_id=run.eval_run_id,
        created_at=run.created_at, started_at=run.started_at, ended_at=run.ended_at,
        plan=run.plan, subagents=run.subagents, sources=run.sources,
        report_ready=bool(run.report), error=run.error, evaluation=run.evaluation,
        event_count=run.event_count, stats=stats(run),
    )


def sse(event: Event) -> str:
    return f"id: {event.seq}\nevent: trace\ndata: {event.model_dump_json()}\n\n"
