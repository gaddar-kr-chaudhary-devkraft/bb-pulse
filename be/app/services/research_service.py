"""Business logic: create runs, execute the Plan → Research → Synthesis → Citations → Report pipeline."""
from __future__ import annotations

import asyncio
import re
import time
from datetime import datetime
from typing import Optional

from app.core.config import get_settings
from app.models.repository import RunRepository
from app.models.schemas import Effort, Phase, Run, RunStatus
from app.services.agents.citation_agent import CitationAgent
from app.services.agents.judge import evaluate
from app.services.agents.lead_agent import LeadAgent
from app.services.event_bus import EventBus, event_bus
from app.services.kb.kb_service import get_kb_service
from app.services.run_context import RunContext


def make_run_id(query: str) -> str:
    words = re.sub(r"[^a-z0-9 ]+", " ", query.lower()).split()
    slug = "-".join(words)[:48].rstrip("-") or "research"
    return f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{slug}"


class ResearchService:
    def __init__(self, repo: RunRepository, bus: EventBus):
        self.repo = repo
        self.bus = bus
        self._tasks: dict[str, asyncio.Task] = {}

    # ---- lifecycle --------------------------------------------------------
    def recover_interrupted(self) -> None:
        """Runs that were in flight when the server stopped are marked interrupted (state is checkpointed)."""
        for run in self.repo.list_runs():
            if run.status in (RunStatus.running, RunStatus.queued):
                run.status = RunStatus.interrupted
                run.error = "server restarted during run"
                run.ended_at = run.ended_at or time.time()
                self.repo.save_run(run)

    def is_active(self, run_id: str) -> bool:
        t = self._tasks.get(run_id)
        return bool(t and not t.done())

    # ---- commands ---------------------------------------------------------
    def start(self, query: str, effort: Effort, knowledge_base_id: Optional[str] = None, use_web: bool = True,
              origin: str = "user", eval_run_id: Optional[str] = None) -> Run:
        s = get_settings()
        kb = None
        if knowledge_base_id:
            kb = get_kb_service().get(knowledge_base_id)
            if not kb:
                raise KeyError(knowledge_base_id)
            if not kb.documents:
                raise ValueError("knowledge base has no documents yet")
        run = Run(
            id=make_run_id(query), query=query.strip(), effort=effort,
            lead_model=s.lead_model, worker_model=s.worker_model,
            search_provider=s.search_provider if (use_web or not kb) else "off",
            knowledge_base_id=kb.id if kb else None,
            knowledge_base_name=kb.name if kb else None,
            use_web=use_web or not kb,
            origin=origin,
            eval_run_id=eval_run_id,
            created_at=time.time(),
        )
        self.repo.save_run(run)
        self._tasks[run.id] = asyncio.create_task(self._execute(run))
        return run

    async def wait(self, run_id: str) -> Optional[Run]:
        """Await a run's completion (used by the eval runner)."""
        task = self._tasks.get(run_id)
        if task:
            try:
                await asyncio.shield(task)
            except asyncio.CancelledError:
                if task.cancelled():
                    pass
                else:
                    raise
        return self.repo.get_run(run_id)

    def cancel(self, run_id: str) -> bool:
        t = self._tasks.get(run_id)
        if t and not t.done():
            t.cancel()
            return True
        return False

    def get(self, run_id: str) -> Optional[Run]:
        return self.repo.get_run(run_id)

    def list(self) -> list[Run]:
        return self.repo.list_runs()

    def delete(self, run_id: str) -> bool:
        self.cancel(run_id)
        return self.repo.delete_run(run_id)

    async def evaluate(self, run_id: str) -> Optional[Run]:
        run = self.repo.get_run(run_id)
        if not run or not run.report:
            return None
        ctx = RunContext(run, self.repo, self.bus)
        run.evaluation = await evaluate(ctx)
        ctx.checkpoint(force=True)
        return run

    # ---- pipeline ---------------------------------------------------------
    async def _execute(self, run: Run) -> None:
        ctx = RunContext(run, self.repo, self.bus)
        run.status = RunStatus.running
        run.started_at = time.time()
        ctx.emit("run_start", "", f"run_id={run.id} query={run.query}"
                 + (f" kb={run.knowledge_base_name} web={run.use_web}" if run.knowledge_base_id else ""),
                 effort=run.effort.value, knowledge_base=run.knowledge_base_id, use_web=run.use_web)
        try:
            ctx.set_phase(Phase.plan)
            lead = LeadAgent(ctx)
            await lead.research()                       # plan + parallel subagent batches + iteration
            draft = await lead.synthesize()             # synthesis from memory
            report = await CitationAgent(ctx).cite(draft)  # attribution
            ctx.set_phase(Phase.report)
            run.report = report
            self.repo.save_text(run.id, "report.md", report)
            ctx.emit("report_ready", "lead", f"{len(report)} chars · {run.citations_count} citations")
            run.status = RunStatus.complete
            run.phase = Phase.done
        except asyncio.CancelledError:
            run.status = RunStatus.failed
            run.error = "cancelled by user"
        except Exception as e:  # noqa: BLE001
            run.status = RunStatus.failed
            run.error = f"{type(e).__name__}: {str(e)[:500]}"
            ctx.emit("error", "lead", run.error)
        finally:
            run.ended_at = time.time()
            ctx.emit("run_end", "", f"status={run.status.value} elapsed={run.ended_at - run.started_at:.1f}s",
                     status=run.status.value)
            ctx.checkpoint(force=True)
            self.bus.close(run.id)
            self._tasks.pop(run.id, None)


_service: Optional[ResearchService] = None


def get_research_service() -> ResearchService:
    global _service
    if _service is None:
        _service = ResearchService(RunRepository(get_settings().data_dir), event_bus)
    return _service
