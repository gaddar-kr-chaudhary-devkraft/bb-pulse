"""Controllers (the C in MVC): HTTP routes for research runs."""
from __future__ import annotations

import asyncio
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.models.schemas import Effort, RunStatus
from app.services.research_service import ResearchService, get_research_service
from app.views import run_view

router = APIRouter(prefix="/api", tags=["research"])


class CreateRunRequest(BaseModel):
    query: str = Field(min_length=3, max_length=2000)
    effort: Effort = Effort.auto
    knowledge_base_id: Optional[str] = Field(default=None, description="Optional knowledge base to use as context")
    use_web: bool = Field(default=True, description="When a knowledge base is attached, also allow web search")


@router.get("/config")
def config():
    s = get_settings()
    return {"lead_model": s.lead_model, "worker_model": s.worker_model,
            "citation_model": s.citation_model, "search_provider": s.search_provider}


@router.post("/runs", response_model=run_view.RunDetailView, status_code=201)
async def create_run(body: CreateRunRequest, svc: ResearchService = Depends(get_research_service)):
    try:
        run = svc.start(body.query, body.effort, body.knowledge_base_id, body.use_web)
    except KeyError:
        raise HTTPException(404, "knowledge base not found")
    except ValueError as e:
        raise HTTPException(400, str(e))
    return run_view.detail(run)


@router.get("/runs", response_model=list[run_view.RunSummaryView])
def list_runs(include_evals: bool = False, svc: ResearchService = Depends(get_research_service)):
    """Eval-generated runs are hidden from the recent-runs list unless include_evals=true."""
    return [run_view.summary(r) for r in svc.list() if include_evals or r.origin != "eval"]


def _get_or_404(svc: ResearchService, run_id: str):
    run = svc.get(run_id)
    if not run:
        raise HTTPException(404, "run not found")
    return run


@router.get("/runs/{run_id}", response_model=run_view.RunDetailView)
def get_run(run_id: str, svc: ResearchService = Depends(get_research_service)):
    return run_view.detail(_get_or_404(svc, run_id))


@router.get("/runs/{run_id}/report", response_model=run_view.ReportView)
def get_report(run_id: str, svc: ResearchService = Depends(get_research_service)):
    run = _get_or_404(svc, run_id)
    if not run.report:
        raise HTTPException(404, "report not ready")
    return run_view.ReportView(id=run.id, markdown=run.report)


@router.get("/runs/{run_id}/events", response_model=run_view.EventsView)
def get_events(run_id: str, after: int = 0, svc: ResearchService = Depends(get_research_service)):
    _get_or_404(svc, run_id)
    events = list(svc.repo.read_events(run_id, after))
    return run_view.EventsView(events=events, last_seq=events[-1].seq if events else after)


@router.get("/runs/{run_id}/stream")
async def stream_events(run_id: str, request: Request, after: int = 0,
                        svc: ResearchService = Depends(get_research_service)):
    """Server-Sent Events: replay trace after `after`, then stream live until the run ends."""
    _get_or_404(svc, run_id)
    queue = svc.bus.subscribe(run_id)  # subscribe before replay so nothing is missed

    async def gen():
        last = after
        try:
            for ev in svc.repo.read_events(run_id, after):
                last = ev.seq
                yield run_view.sse(ev)
            run = svc.get(run_id)
            if not svc.is_active(run_id) or (run and run.status not in (RunStatus.running, RunStatus.queued)):
                yield "event: end\ndata: {}\n\n"
                return
            while True:
                if await request.is_disconnected():
                    return
                try:
                    ev = await asyncio.wait_for(queue.get(), timeout=15)
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
                    continue
                if ev is None:
                    yield "event: end\ndata: {}\n\n"
                    return
                if ev.seq <= last:
                    continue
                last = ev.seq
                yield run_view.sse(ev)
        finally:
            svc.bus.unsubscribe(run_id, queue)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@router.post("/runs/{run_id}/cancel")
def cancel_run(run_id: str, svc: ResearchService = Depends(get_research_service)):
    _get_or_404(svc, run_id)
    return {"cancelled": svc.cancel(run_id)}


@router.post("/runs/{run_id}/evaluate", response_model=run_view.RunDetailView)
async def evaluate_run(run_id: str, svc: ResearchService = Depends(get_research_service)):
    _get_or_404(svc, run_id)
    if svc.is_active(run_id):
        raise HTTPException(409, "run still in progress")
    run = await svc.evaluate(run_id)
    if not run:
        raise HTTPException(400, "run has no report to evaluate")
    return run_view.detail(run)


@router.delete("/runs/{run_id}")
def delete_run(run_id: str, svc: ResearchService = Depends(get_research_service)):
    if not svc.delete(run_id):
        raise HTTPException(404, "run not found")
    return {"deleted": True}
