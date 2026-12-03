"""Views for eval responses."""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel

from app.models.eval_schemas import EvalCase, EvalCaseResult, EvalRun, EvalSuite, EvalSummary


class EvalRunBrief(BaseModel):
    id: str
    suite_id: str
    suite_name: str
    label: str
    status: str
    lead_model: str
    worker_model: str
    effort_override: Optional[str]
    created_at: float
    ended_at: Optional[float]
    summary: EvalSummary


class EvalSuiteView(BaseModel):
    id: str
    name: str
    description: str
    created_at: float
    updated_at: float
    cases: list[EvalCase]
    case_count: int
    last_run: Optional[EvalRunBrief]


class EvalRunView(EvalRunBrief):
    concurrency: int
    started_at: Optional[float]
    results: list[EvalCaseResult]
    error: Optional[str]
    previous: Optional[EvalRunBrief]   # most recent earlier completed run of the same suite, for deltas


def brief(r: EvalRun) -> EvalRunBrief:
    return EvalRunBrief(
        id=r.id, suite_id=r.suite_id, suite_name=r.suite_name, label=r.label, status=r.status,
        lead_model=r.lead_model, worker_model=r.worker_model,
        effort_override=r.effort_override.value if r.effort_override else None,
        created_at=r.created_at, ended_at=r.ended_at, summary=r.summary,
    )


def suite(s: EvalSuite, runs: list[EvalRun]) -> EvalSuiteView:
    return EvalSuiteView(
        id=s.id, name=s.name, description=s.description, created_at=s.created_at, updated_at=s.updated_at,
        cases=s.cases, case_count=len(s.cases), last_run=brief(runs[0]) if runs else None,
    )


def run(r: EvalRun, history: list[EvalRun]) -> EvalRunView:
    prev = next((h for h in history if h.created_at < r.created_at and h.status == "complete"), None)
    b = brief(r)
    return EvalRunView(
        **b.model_dump(), concurrency=r.concurrency, started_at=r.started_at, results=r.results,
        error=r.error, previous=brief(prev) if prev else None,
    )
