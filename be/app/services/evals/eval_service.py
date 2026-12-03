"""Eval business logic: suites/cases CRUD and the eval runner.

An eval run executes every case through the real research pipeline (bounded concurrency), then grades each
final report with the single-call LLM-as-judge rubric — optionally against a reference answer and a list of
required facts — and aggregates the results so versions can be compared.
"""
from __future__ import annotations

import asyncio
import re
import time
import uuid
from datetime import datetime
from statistics import mean
from typing import Optional

from app.core.config import get_settings
from app.models.eval_repository import EvalRepository
from app.models.eval_schemas import EvalCase, EvalCaseResult, EvalRun, EvalSuite, EvalSummary
from app.models.schemas import Effort, RunStatus
from app.services.agents.judge import CRITERIA, evaluate
from app.services.research_service import ResearchService, get_research_service
from app.services.run_context import RunContext

from .starter import STARTER_CASES, STARTER_DESCRIPTION, STARTER_NAME

MAX_CONCURRENCY = 4
FACT_RECALL_PASS = 0.75


def _slug(s: str, n: int = 30) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:n].strip("-") or "suite"


def _avg(values: list[float]) -> Optional[float]:
    return round(mean(values), 3) if values else None


class EvalService:
    def __init__(self, repo: EvalRepository, research: ResearchService):
        self.repo = repo
        self.research = research
        self._tasks: dict[str, asyncio.Task] = {}

    # ---- suites -----------------------------------------------------------
    def list_suites(self) -> list[EvalSuite]:
        return self.repo.list_suites()

    def get_suite(self, suite_id: str) -> Optional[EvalSuite]:
        return self.repo.get_suite(suite_id)

    def create_suite(self, name: str, description: str = "", cases: list[dict] | None = None) -> EvalSuite:
        now = time.time()
        suite = EvalSuite(id=f"{_slug(name)}-{uuid.uuid4().hex[:6]}", name=name.strip()[:120],
                          description=description.strip()[:1000], created_at=now, updated_at=now)
        for c in cases or []:
            suite.cases.append(EvalCase(id=uuid.uuid4().hex[:8], **c))
        self.repo.save_suite(suite)
        return suite

    def create_starter(self) -> EvalSuite:
        return self.create_suite(STARTER_NAME, STARTER_DESCRIPTION, [dict(c) for c in STARTER_CASES])

    def update_suite(self, suite_id: str, name: Optional[str], description: Optional[str]) -> EvalSuite:
        suite = self._suite(suite_id)
        if name is not None:
            suite.name = name.strip()[:120] or suite.name
        if description is not None:
            suite.description = description.strip()[:1000]
        return self._touch(suite)

    def delete_suite(self, suite_id: str) -> bool:
        for r in self.repo.list_runs(suite_id):
            self.cancel(r.id)
        return self.repo.delete_suite(suite_id)

    def upsert_case(self, suite_id: str, data: dict, case_id: Optional[str] = None) -> EvalSuite:
        suite = self._suite(suite_id)
        data = {**data, "must_include": [f.strip() for f in data.get("must_include", []) if f and f.strip()],
                "tags": [t.strip() for t in data.get("tags", []) if t and t.strip()]}
        if case_id:
            for i, c in enumerate(suite.cases):
                if c.id == case_id:
                    suite.cases[i] = EvalCase(id=case_id, **data)
                    break
            else:
                raise KeyError(case_id)
        else:
            suite.cases.append(EvalCase(id=uuid.uuid4().hex[:8], **data))
        return self._touch(suite)

    def delete_case(self, suite_id: str, case_id: str) -> EvalSuite:
        suite = self._suite(suite_id)
        suite.cases = [c for c in suite.cases if c.id != case_id]
        return self._touch(suite)

    def _suite(self, suite_id: str) -> EvalSuite:
        suite = self.repo.get_suite(suite_id)
        if not suite:
            raise KeyError(suite_id)
        return suite

    def _touch(self, suite: EvalSuite) -> EvalSuite:
        suite.updated_at = time.time()
        self.repo.save_suite(suite)
        return suite

    # ---- eval runs --------------------------------------------------------
    def list_runs(self, suite_id: Optional[str] = None) -> list[EvalRun]:
        return self.repo.list_runs(suite_id)

    def get_run(self, run_id: str) -> Optional[EvalRun]:
        return self.repo.get_run(run_id)

    def delete_run(self, run_id: str) -> bool:
        self.cancel(run_id)
        return self.repo.delete_run(run_id)

    def is_active(self, run_id: str) -> bool:
        t = self._tasks.get(run_id)
        return bool(t and not t.done())

    def cancel(self, run_id: str) -> bool:
        t = self._tasks.get(run_id)
        if t and not t.done():
            t.cancel()
            return True
        return False

    def recover_interrupted(self) -> None:
        for r in self.repo.list_runs():
            if r.status in ("queued", "running"):
                r.status = "interrupted"
                r.error = "server restarted during eval"
                r.ended_at = r.ended_at or time.time()
                self.repo.save_run(r)

    def start(self, suite_id: str, label: str = "", concurrency: int = 2,
              effort_override: Optional[Effort] = None, case_ids: Optional[list[str]] = None) -> EvalRun:
        suite = self._suite(suite_id)
        cases = [c for c in suite.cases if not case_ids or c.id in case_ids]
        if not cases:
            raise ValueError("suite has no cases to run")
        s = get_settings()
        er = EvalRun(
            id=f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{_slug(suite.name, 24)}-{uuid.uuid4().hex[:4]}",
            suite_id=suite.id, suite_name=suite.name, label=label.strip()[:120],
            lead_model=s.lead_model, worker_model=s.worker_model,
            effort_override=effort_override, concurrency=max(1, min(MAX_CONCURRENCY, concurrency)),
            created_at=time.time(),
            results=[EvalCaseResult(case_id=c.id, query=c.query) for c in cases],
        )
        er.summary = EvalSummary(cases=len(cases))
        self.repo.save_run(er)
        self._tasks[er.id] = asyncio.create_task(self._execute(er, {c.id: c for c in cases}))
        return er

    async def _execute(self, er: EvalRun, cases: dict[str, EvalCase]) -> None:
        er.status = "running"
        er.started_at = time.time()
        self.repo.save_run(er)
        sem = asyncio.Semaphore(er.concurrency)

        async def one(res: EvalCaseResult) -> None:
            case = cases[res.case_id]
            async with sem:
                res.status = "running"
                self.repo.save_run(er)
                try:
                    run = self.research.start(
                        case.query, er.effort_override or case.effort, case.knowledge_base_id, case.use_web,
                        origin="eval", eval_run_id=er.id,
                    )
                    res.run_id = run.id
                    self.repo.save_run(er)
                    run = await self.research.wait(run.id)
                    if not run or run.status != RunStatus.complete or not run.report:
                        res.status = "error"
                        res.error = (run.error if run else None) or "research run did not complete"
                        return
                    res.status = "judging"
                    self.repo.save_run(er)
                    ctx = RunContext(run, self.research.repo, self.research.bus)
                    ev = await evaluate(ctx, case.reference_answer or None, case.must_include or None)
                    run.evaluation = ev
                    ctx.checkpoint(force=True)
                    passed = ev.passed and (ev.fact_recall is None or ev.fact_recall >= FACT_RECALL_PASS)
                    res.scores, res.overall, res.passed = ev.scores, ev.overall, passed
                    res.reference_match, res.facts, res.fact_recall = ev.reference_match, ev.facts, ev.fact_recall
                    res.notes = ev.notes
                    res.tokens = run.tokens_in + run.tokens_out
                    res.tool_calls, res.subagents = run.tool_calls, len(run.subagents)
                    res.citations = run.citations_count
                    res.elapsed_s = round((run.ended_at or time.time()) - (run.started_at or time.time()), 1)
                    res.status = "done"
                except asyncio.CancelledError:
                    if res.run_id:
                        self.research.cancel(res.run_id)
                    res.status = "cancelled"
                    raise
                except Exception as e:  # noqa: BLE001
                    res.status = "error"
                    res.error = f"{type(e).__name__}: {str(e)[:300]}"
                finally:
                    er.summary = self._summarize(er)
                    self.repo.save_run(er)

        try:
            await asyncio.gather(*(one(r) for r in er.results))
            er.status = "complete"
        except asyncio.CancelledError:
            er.status = "cancelled"
            for r in er.results:
                if r.status in ("queued", "running", "judging"):
                    if r.run_id:
                        self.research.cancel(r.run_id)
                    r.status = "cancelled"
        except Exception as e:  # noqa: BLE001
            er.status = "failed"
            er.error = f"{type(e).__name__}: {str(e)[:300]}"
        finally:
            er.ended_at = time.time()
            er.summary = self._summarize(er)
            self.repo.save_run(er)
            self._tasks.pop(er.id, None)

    @staticmethod
    def _summarize(er: EvalRun) -> EvalSummary:
        done = [r for r in er.results if r.status == "done"]
        return EvalSummary(
            cases=len(er.results),
            completed=len(done),
            errors=sum(1 for r in er.results if r.status == "error"),
            pass_rate=_avg([1.0 if r.passed else 0.0 for r in done]),
            avg_overall=_avg([r.overall for r in done if r.overall is not None]),
            avg_scores={k: v for k in CRITERIA if (v := _avg([r.scores[k] for r in done if k in r.scores])) is not None},
            avg_reference_match=_avg([r.reference_match for r in done if r.reference_match is not None]),
            avg_fact_recall=_avg([r.fact_recall for r in done if r.fact_recall is not None]),
            total_tokens=sum(r.tokens for r in er.results),
            avg_tokens=_avg([float(r.tokens) for r in done]),
            avg_elapsed_s=_avg([r.elapsed_s for r in done if r.elapsed_s is not None]),
            avg_tool_calls=_avg([float(r.tool_calls) for r in done]),
        )


_service: Optional[EvalService] = None


def get_eval_service() -> EvalService:
    global _service
    if _service is None:
        _service = EvalService(EvalRepository(get_settings().data_dir), get_research_service())
    return _service
