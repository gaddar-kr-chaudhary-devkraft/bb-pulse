"""Controllers for evaluation suites and eval runs."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.models.schemas import Effort
from app.services.evals.eval_service import EvalService, get_eval_service
from app.views import eval_view

router = APIRouter(prefix="/api/evals", tags=["evals"])


class SuiteRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)


class SuitePatch(BaseModel):
    name: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)


class CaseRequest(BaseModel):
    query: str = Field(min_length=3, max_length=2000)
    effort: Effort = Effort.auto
    knowledge_base_id: Optional[str] = None
    use_web: bool = True
    reference_answer: str = Field(default="", max_length=10000)
    must_include: list[str] = Field(default_factory=list, max_length=30)
    tags: list[str] = Field(default_factory=list, max_length=10)


class StartRequest(BaseModel):
    label: str = Field(default="", max_length=120)
    concurrency: int = Field(default=2, ge=1, le=4)
    effort_override: Optional[Effort] = None
    case_ids: Optional[list[str]] = None


def _suite_view(svc: EvalService, suite_id: str):
    s = svc.get_suite(suite_id)
    if not s:
        raise HTTPException(404, "suite not found")
    return eval_view.suite(s, svc.list_runs(suite_id))


# ---- suites ---------------------------------------------------------------
@router.get("/suites", response_model=list[eval_view.EvalSuiteView])
def list_suites(svc: EvalService = Depends(get_eval_service)):
    return [eval_view.suite(s, svc.list_runs(s.id)) for s in svc.list_suites()]


@router.post("/suites", response_model=eval_view.EvalSuiteView, status_code=201)
def create_suite(body: SuiteRequest, svc: EvalService = Depends(get_eval_service)):
    return eval_view.suite(svc.create_suite(body.name, body.description), [])


@router.post("/suites/starter", response_model=eval_view.EvalSuiteView, status_code=201)
def create_starter(svc: EvalService = Depends(get_eval_service)):
    return eval_view.suite(svc.create_starter(), [])


@router.get("/suites/{suite_id}", response_model=eval_view.EvalSuiteView)
def get_suite(suite_id: str, svc: EvalService = Depends(get_eval_service)):
    return _suite_view(svc, suite_id)


@router.patch("/suites/{suite_id}", response_model=eval_view.EvalSuiteView)
def patch_suite(suite_id: str, body: SuitePatch, svc: EvalService = Depends(get_eval_service)):
    try:
        svc.update_suite(suite_id, body.name, body.description)
    except KeyError:
        raise HTTPException(404, "suite not found")
    return _suite_view(svc, suite_id)


@router.delete("/suites/{suite_id}")
def delete_suite(suite_id: str, svc: EvalService = Depends(get_eval_service)):
    if not svc.delete_suite(suite_id):
        raise HTTPException(404, "suite not found")
    return {"deleted": True}


# ---- cases ----------------------------------------------------------------
@router.post("/suites/{suite_id}/cases", response_model=eval_view.EvalSuiteView, status_code=201)
def add_case(suite_id: str, body: CaseRequest, svc: EvalService = Depends(get_eval_service)):
    try:
        svc.upsert_case(suite_id, body.model_dump())
    except KeyError:
        raise HTTPException(404, "suite not found")
    return _suite_view(svc, suite_id)


@router.put("/suites/{suite_id}/cases/{case_id}", response_model=eval_view.EvalSuiteView)
def update_case(suite_id: str, case_id: str, body: CaseRequest, svc: EvalService = Depends(get_eval_service)):
    try:
        svc.upsert_case(suite_id, body.model_dump(), case_id)
    except KeyError:
        raise HTTPException(404, "suite or case not found")
    return _suite_view(svc, suite_id)


@router.delete("/suites/{suite_id}/cases/{case_id}", response_model=eval_view.EvalSuiteView)
def delete_case(suite_id: str, case_id: str, svc: EvalService = Depends(get_eval_service)):
    try:
        svc.delete_case(suite_id, case_id)
    except KeyError:
        raise HTTPException(404, "suite not found")
    return _suite_view(svc, suite_id)


# ---- eval runs ------------------------------------------------------------
@router.post("/suites/{suite_id}/run", response_model=eval_view.EvalRunView, status_code=201)
async def start_eval(suite_id: str, body: StartRequest, svc: EvalService = Depends(get_eval_service)):
    try:
        er = svc.start(suite_id, body.label, body.concurrency, body.effort_override, body.case_ids)
    except KeyError:
        raise HTTPException(404, "suite not found")
    except ValueError as e:
        raise HTTPException(400, str(e))
    return eval_view.run(er, svc.list_runs(suite_id))


@router.get("/runs", response_model=list[eval_view.EvalRunBrief])
def list_eval_runs(suite_id: Optional[str] = None, svc: EvalService = Depends(get_eval_service)):
    return [eval_view.brief(r) for r in svc.list_runs(suite_id)]


@router.get("/runs/{run_id}", response_model=eval_view.EvalRunView)
def get_eval_run(run_id: str, svc: EvalService = Depends(get_eval_service)):
    er = svc.get_run(run_id)
    if not er:
        raise HTTPException(404, "eval run not found")
    return eval_view.run(er, svc.list_runs(er.suite_id))


@router.post("/runs/{run_id}/cancel")
def cancel_eval_run(run_id: str, svc: EvalService = Depends(get_eval_service)):
    if not svc.get_run(run_id):
        raise HTTPException(404, "eval run not found")
    return {"cancelled": svc.cancel(run_id)}


@router.delete("/runs/{run_id}")
def delete_eval_run(run_id: str, svc: EvalService = Depends(get_eval_service)):
    if not svc.delete_run(run_id):
        raise HTTPException(404, "eval run not found")
    return {"deleted": True}
