"""Research subagent: an LLM running web tools in a loop with interleaved reflection."""
from __future__ import annotations

import asyncio
import json
import time
import uuid
from typing import Any

from app.core import llm
from app.core.config import get_settings
from app.models.schemas import Finding, SubagentState, ToolCallRecord
from app.services.run_context import RunContext
from app.services.kb.kb_service import KBService, get_kb_service
from app.services.tools.fetch import FetchError, fetch_url
from app.services.tools.search import web_search

from .prompts import SUBAGENT_SYSTEM, subagent_knowledge_section, subagent_tools, today

BUDGETED_TOOLS = {"web_search", "fetch_url", "search_knowledge_base"}


def _args(raw: str) -> dict:
    try:
        return json.loads(raw or "{}")
    except json.JSONDecodeError:
        return {}


class Subagent:
    def __init__(self, ctx: RunContext, state: SubagentState, reasoning_effort: str):
        self.ctx = ctx
        self.state = state
        self.agent = f"sub:{state.task_id}"
        self.reasoning_effort = reasoning_effort
        self.settings = get_settings()
        self.used = 0
        run = ctx.run
        self.kb_id = run.knowledge_base_id
        self.tools = subagent_tools(bool(self.kb_id), run.use_web)
        self.tool_names = {t["function"]["name"] for t in self.tools}

    # ------------------------------------------------------------------ tools
    async def _search(self, query: str) -> str:
        rec = self._start_record("search", query)
        try:
            rows = await web_search(self.ctx, self.agent, query)
        except Exception as e:
            return self._fail_record(rec, f"search failed: {type(e).__name__}: {str(e)[:200]}")
        lines = []
        for r in rows:
            src = self.ctx.add_source(r["url"], r.get("title", ""), r.get("snippet", ""), self.agent)
            lines.append(f"[{src.id}] {src.title or '(untitled)'}\n  {src.url}\n  {(r.get('snippet') or src.snippet)[:500]}")
        self._ok_record(rec, results=len(rows))
        if not lines:
            return f"No results for '{query}'. Try a broader or differently worded query."
        return f"Search results for '{query}':\n\n" + "\n\n".join(lines)

    async def _fetch(self, url: str) -> str:
        rec = self._start_record("fetch", url)
        try:
            page = await fetch_url(url)
        except FetchError as e:
            return self._fail_record(rec, f"fetch failed for {url}: {e}")
        except Exception as e:
            return self._fail_record(rec, f"fetch failed for {url}: {type(e).__name__}")
        src = self.ctx.source_by_url(url) or self.ctx.add_source(page["url"], page["title"], "", self.agent)
        src.read_in_full = True
        if page["title"] and not src.title:
            src.title = page["title"]
        self._ok_record(rec)
        trunc = " (truncated)" if page["truncated"] else ""
        return f"[{src.id}] {page['title']}\n{page['url']}\n\nPage text{trunc}:\n{page['text']}"

    async def _kb_search(self, query: str) -> str:
        rec = self._start_record("kb", query)
        if not self.kb_id:
            return self._fail_record(rec, "no knowledge base attached to this run")
        try:
            hits = get_kb_service().search(self.kb_id, query, k=6)
        except KeyError:
            return self._fail_record(rec, "knowledge base no longer exists")
        kb_name = self.ctx.run.knowledge_base_name or "knowledge base"
        lines = []
        for h in hits:
            src = self.ctx.add_source(
                KBService.chunk_url(self.kb_id, h.doc_id, h.chunk_index),
                f"{h.doc_name} · passage {h.chunk_index + 1}/{h.chunk_total}",
                h.text[:500], self.agent,
            )
            src.domain = f"kb · {kb_name}"
            src.read_in_full = True
            lines.append(f"[{src.id}] {h.doc_name} — passage {h.chunk_index + 1}/{h.chunk_total} (score {h.score})\n{h.text}")
        self._ok_record(rec, results=len(hits))
        if not lines:
            return (f"No knowledge-base passages matched '{query}'. Try different keywords, synonyms, "
                    "or names that appear in the documents.")
        return f"Knowledge-base results for '{query}':\n\n" + "\n\n---\n\n".join(lines)

    def _start_record(self, kind: str, label: str) -> ToolCallRecord:
        rec = ToolCallRecord(id=uuid.uuid4().hex[:8], kind=kind, label=label[:300], started_t=self.ctx.elapsed())
        self.state.tool_calls.append(rec)
        self.ctx.run.tool_calls += 1
        tool = {"search": "web_search", "fetch": "fetch_url", "kb": "search_knowledge_base"}[kind]
        self.ctx.emit("tool_start", self.agent, f"{tool} {label[:200]}", kind=kind)
        return rec

    def _ok_record(self, rec: ToolCallRecord, results: int | None = None) -> None:
        rec.status = "ok"
        rec.results = results
        rec.duration_s = round(self.ctx.elapsed() - rec.started_t, 2)
        extra = f" · {results} results" if results is not None else ""
        self.ctx.emit("tool_call", self.agent, f"{rec.kind} · {rec.duration_s:.1f}s{extra} · {rec.label[:160]}",
                      kind=rec.kind, status="ok", duration=rec.duration_s)

    def _fail_record(self, rec: ToolCallRecord, msg: str) -> str:
        rec.status = "error"
        rec.error = msg[:300]
        rec.duration_s = round(self.ctx.elapsed() - rec.started_t, 2)
        self.ctx.run.errors_recovered += 1
        self.ctx.emit("tool_error", self.agent, msg[:300], kind=rec.kind)
        return f"ERROR: {msg}. Adapt: try a different source or rely on snippets."

    async def _dispatch(self, name: str, args: dict) -> str:
        if name not in self.tool_names:
            return f"Tool '{name}' is not available in this run. Available: {', '.join(sorted(self.tool_names))}."
        if name == "search_knowledge_base":
            return await self._kb_search(str(args.get("query", "")).strip() or self.state.objective[:80])
        if name == "web_search":
            return await self._search(str(args.get("query", "")).strip() or self.state.objective[:80])
        if name == "fetch_url":
            return await self._fetch(str(args.get("url", "")).strip())
        if name == "think":
            self.ctx.emit("thought", self.agent, str(args.get("thought", ""))[:1500])
            return "Noted."
        return f"Unknown tool {name}"

    # ------------------------------------------------------------------- loop
    async def run(self) -> SubagentState:
        st = self.state
        st.status = "running"
        st.started_t = self.ctx.elapsed()
        self.ctx.emit(
            "agent_start", self.agent,
            f"role=subagent model={self.settings.worker_model} budget={st.max_tool_calls} objective={st.objective[:300]}",
            role="subagent", category=st.category,
        )
        system = SUBAGENT_SYSTEM.format(
            today=today(), query=self.ctx.run.query, task_id=st.task_id, objective=st.objective,
            output_format=st.output_format, tool_guidance=st.tool_guidance, boundaries=st.boundaries,
            max_tool_calls=st.max_tool_calls,
            tool_names=", ".join(n for n in ("search_knowledge_base", "web_search", "fetch_url") if n in self.tool_names),
            knowledge_section=subagent_knowledge_section(self.ctx.run.knowledge_base_name if self.kb_id else None,
                                                         self.ctx.run.use_web),
        )
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system},
            {"role": "user", "content": "Begin. Plan briefly with `think`, then research in parallel."},
        ]
        result: dict | None = None
        budget_hit = False
        try:
            for _turn in range(self.settings.max_subagent_turns):
                force_finish = self.used >= st.max_tool_calls
                if force_finish:
                    budget_hit = True
                msg = await llm.chat(
                    self.ctx, self.agent, self.settings.worker_model, messages,
                    tools=self.tools,
                    tool_choice={"type": "function", "function": {"name": "complete_task"}} if force_finish else "auto",
                    reasoning_effort=self.reasoning_effort,
                    max_completion_tokens=12000,
                )
                if msg.content:
                    self.ctx.emit("thought", self.agent, msg.content[:1500])
                calls = msg.tool_calls or []
                if not calls:
                    messages.append({"role": "assistant", "content": msg.content or ""})
                    messages.append({"role": "user", "content": "Call `complete_task` now with your findings and source ids."})
                    continue
                messages.append(llm.assistant_message(msg))

                finish = next((c for c in calls if c.function.name == "complete_task"), None)
                if finish:
                    result = _args(finish.function.arguments)
                    break

                # Enforce budget: only execute budgeted calls up to the remaining budget.
                remaining = st.max_tool_calls - self.used
                coros, order = [], []
                for c in calls:
                    name = c.function.name
                    if name in BUDGETED_TOOLS:
                        if remaining <= 0:
                            order.append((c, None))
                            continue
                        remaining -= 1
                        self.used += 1
                    order.append((c, len(coros)))
                    coros.append(self._dispatch(name, _args(c.function.arguments)))
                outputs = await asyncio.gather(*coros)  # parallel tool execution
                for c, idx in order:
                    content = outputs[idx] if idx is not None else "Skipped: tool-call budget exhausted."
                    messages.append({"role": "tool", "tool_call_id": c.id, "content": content})
                if self.used >= st.max_tool_calls:
                    messages.append({"role": "user", "content": "Tool budget reached. Call `complete_task` now."})
            else:
                budget_hit = True

            if result is None:
                # Final forced wrap-up.
                msg = await llm.chat(
                    self.ctx, self.agent, self.settings.worker_model,
                    messages + [{"role": "user", "content": "Finish now: call complete_task."}],
                    tools=self.tools,
                    tool_choice={"type": "function", "function": {"name": "complete_task"}},
                    reasoning_effort="low", max_completion_tokens=8000,
                )
                for c in msg.tool_calls or []:
                    if c.function.name == "complete_task":
                        result = _args(c.function.arguments)
                budget_hit = True
            self._apply_result(result or {}, budget_hit)
        except Exception as e:
            st.status = "failed"
            st.error = f"{type(e).__name__}: {str(e)[:300]}"
            self.ctx.emit("agent_error", self.agent, st.error)
        st.ended_t = self.ctx.elapsed()
        self.ctx.emit(
            "agent_end", self.agent,
            f"status={st.status} findings={len(st.findings)} tool_calls={len(st.tool_calls)} "
            f"tokens={st.tokens_in + st.tokens_out}",
            status=st.status,
        )
        # Persist full output as an artifact (lead gets a lightweight reference).
        self.ctx.repo.save_json(self.ctx.run.id, f"artifacts/{st.task_id}.json", st.model_dump())
        return st

    def _apply_result(self, result: dict, budget_hit: bool) -> None:
        st = self.state
        st.summary = str(result.get("summary", "")).strip()
        st.gaps = [str(g) for g in result.get("gaps", []) or []][:10]
        findings = []
        for f in result.get("findings", []) or []:
            if not isinstance(f, dict) or not f.get("claim"):
                continue
            ids = []
            for ref in f.get("source_ids", []) or []:
                src = self.ctx.resolve_source_ref(str(ref))
                if src and src.id not in ids:
                    ids.append(src.id)
            findings.append(Finding(claim=str(f["claim"]), source_ids=ids, confidence=str(f.get("confidence", "medium"))))
        st.findings = findings
        st.status = "budget_reached" if budget_hit else "done"
        if not st.summary and not findings:
            st.status = "failed"
            st.error = "subagent returned no findings"
