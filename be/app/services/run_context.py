"""Per-run shared state: tracing, token accounting, source registry, checkpointing."""
from __future__ import annotations

import time
from typing import Any, Optional
from urllib.parse import urlparse, urlunparse

from app.models.repository import RunRepository
from app.models.schemas import Event, Phase, Run, Source, SubagentState
from app.services.event_bus import EventBus


def normalize_url(url: str) -> str:
    try:
        p = urlparse(url.strip())
        query = "&".join(q for q in p.query.split("&") if q and not q.lower().startswith("utm_"))
        path = p.path.rstrip("/") or "/"
        return urlunparse((p.scheme.lower(), p.netloc.lower().removeprefix("www."), path, "", query, ""))
    except Exception:
        return url.strip()


class RunContext:
    def __init__(self, run: Run, repo: RunRepository, bus: EventBus):
        self.run = run
        self.repo = repo
        self.bus = bus
        self._seq = run.event_count
        self._url_index: dict[str, Source] = {normalize_url(s.url): s for s in run.sources}
        # Run-wide memo of tool outputs so repeated searches/fetches (by any subagent) are free.
        self.tool_cache: dict[tuple[str, str], str] = {}
        self.failed_hosts: dict[str, int] = {}
        # (tool name, query tokens, cache key, query) of every successful search, for near-duplicate detection.
        self.search_index: list[tuple[str, frozenset[str], tuple[str, str], str]] = []
        self._last_save = 0.0

    # ---- time -------------------------------------------------------------
    def elapsed(self) -> float:
        return round(time.time() - (self.run.started_at or time.time()), 2)

    # ---- persistence ------------------------------------------------------
    def checkpoint(self, force: bool = False) -> None:
        now = time.monotonic()
        if force or now - self._last_save > 0.4:
            self._last_save = now
            self.repo.save_run(self.run)

    # ---- tracing ----------------------------------------------------------
    def emit(self, type_: str, agent: str = "", detail: str = "", **data: Any) -> Event:
        self._seq += 1
        ev = Event(
            seq=self._seq, t=self.elapsed(), ts=time.time(),
            type=type_, agent=agent, detail=detail[:2000], data=data,
        )
        self.run.event_count = self._seq
        self.repo.append_event(self.run.id, ev)
        self.bus.publish(self.run.id, ev)
        self.checkpoint()
        return ev

    def set_phase(self, phase: Phase) -> None:
        self.run.phase = phase
        self.emit("phase", "lead", phase.value, phase=phase.value)

    def record_llm(self, agent: str, model: str, kind: str, tin: int, tout: int, latency: float) -> None:
        self.run.tokens_in += tin
        self.run.tokens_out += tout
        self.run.llm_calls += 1
        sub = self.subagent_for_agent(agent)
        if sub:
            sub.tokens_in += tin
            sub.tokens_out += tout
            sub.llm_calls += 1
        self.emit(
            "llm_call", agent,
            f"{model} · {kind} · {tin}+{tout} tok · {latency:.2f}s",
            model=model, kind=kind, tokens_in=tin, tokens_out=tout, latency=round(latency, 2),
        )

    # ---- subagents --------------------------------------------------------
    def subagent(self, task_id: str) -> Optional[SubagentState]:
        return next((s for s in self.run.subagents if s.task_id == task_id), None)

    def subagent_for_agent(self, agent: str) -> Optional[SubagentState]:
        return self.subagent(agent[4:]) if agent.startswith("sub:") else None

    # ---- sources ----------------------------------------------------------
    def add_source(self, url: str, title: str = "", snippet: str = "", agent: str = "") -> Source:
        key = normalize_url(url)
        src = self._url_index.get(key)
        if src is None:
            src = Source(
                id=f"S{len(self.run.sources) + 1}",
                url=url.strip(),
                title=(title or "").strip()[:300],
                snippet=(snippet or "").strip()[:600],
                domain=urlparse(url).netloc.lower().removeprefix("www."),
            )
            self.run.sources.append(src)
            self._url_index[key] = src
        else:
            if title and not src.title:
                src.title = title.strip()[:300]
            if snippet and not src.snippet:
                src.snippet = snippet.strip()[:600]
        if agent and agent not in src.found_by:
            src.found_by.append(agent)
        return src

    def source_by_id(self, sid: str) -> Optional[Source]:
        sid = sid.strip().upper()
        return next((s for s in self.run.sources if s.id == sid), None)

    def source_by_url(self, url: str) -> Optional[Source]:
        return self._url_index.get(normalize_url(url))

    def resolve_source_ref(self, ref: str) -> Optional[Source]:
        ref = (ref or "").strip()
        if not ref:
            return None
        if ref.upper().startswith("S") and ref[1:].isdigit():
            return self.source_by_id(ref)
        if ref.startswith("http"):
            return self.source_by_url(ref)
        return None
