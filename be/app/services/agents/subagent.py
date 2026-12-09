"""Research subagent: an LLM running web tools in a loop with interleaved reflection."""
from __future__ import annotations

import asyncio
import json
import re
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

from urllib.parse import urlparse

from app.services.run_context import normalize_url

from .prompts import (EFFORT_PROFILES, SUBAGENT_SYSTEM, run_date, subagent_knowledge_section, subagent_tools, time_window,
                      today, window_rules)

BUDGETED_TOOLS = {"web_search", "fetch_url", "search_knowledge_base"}
HOST_FAIL_LIMIT = 2  # after this many failed fetches on a host, further fetches there are refused for free
MAX_REFUNDS = 4      # failed calls given back to a subagent's budget
SITE_LIMIT_WINDOW = 4  # site:X searches per subagent per site when the question has a date window
SITE_LIMIT = 6         # ... otherwise
NEAR_DUP = 0.75        # Jaccard similarity of query words at which a search counts as a reworded repeat

_STOP = {"the", "a", "an", "of", "for", "and", "or", "in", "on", "to", "with", "from", "by", "at", "is", "are",
         "about", "news", "update", "updates", "latest", "new", "recent", "vs", "what", "how"}
_MONTHS = {"jan": "january", "feb": "february", "mar": "march", "apr": "april", "jun": "june", "jul": "july",
           "aug": "august", "sep": "september", "sept": "september", "oct": "october", "nov": "november",
           "dec": "december"}


def _site_domain(site: str) -> str:
    """'site:investor.lilly.com/news' -> 'lilly.com' (searches on any part of one organisation share a limit)."""
    host = site.split(":", 1)[-1].split("/", 1)[0].lower().removeprefix("www.")
    parts = [p for p in host.split(".") if p]
    if len(parts) >= 3 and parts[-2] in {"co", "com", "gov", "ac", "org", "net", "nhs"} and len(parts[-1]) == 2:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def _qtokens(query: str) -> frozenset[str]:
    q = query.lower().replace('"', " ").replace("'", " ")
    out = set()
    for t in re.findall(r"site:[\w./-]+|[a-z0-9]+", q):
        if t.startswith("site:"):
            out.add("site:" + _site_domain(t))
        elif t not in _STOP:
            out.add(_MONTHS.get(t, t))
    return frozenset(out)


def _sites(query: str) -> list[str]:
    return [_site_domain(t) for t in re.findall(r"site:[\w./-]+", query.lower())]


def _cache_key(name: str, args: dict) -> tuple[str, str] | None:
    if name == "web_search" or name == "search_knowledge_base":
        q = " ".join(str(args.get("query", "")).lower().split())
        return (name, q) if q else None
    if name == "fetch_url":
        u = str(args.get("url", "")).strip()
        return (name, normalize_url(u)) if u else None
    return None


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
        self.page_chars = EFFORT_PROFILES.get(ctx.run.effort.value, {}).get("page_chars")
        self.ref = run_date(ctx.run)
        self.refunds = 0
        self.site_counts: dict[str, int] = {}
        self.site_limit = SITE_LIMIT_WINDOW if time_window(ctx.run.query, self.ref) else SITE_LIMIT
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
            page = await fetch_url(url, self.page_chars)
        except Exception as e:
            host = urlparse(url).netloc.lower()
            if host:
                self.ctx.failed_hosts[host] = self.ctx.failed_hosts.get(host, 0) + 1
            reason = str(e) if isinstance(e, FetchError) else type(e).__name__
            return self._fail_record(rec, f"fetch failed for {url}: {reason}")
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

    def _wiki_context(self) -> str:
        """Passages from the wiki pages the lead assigned (plus best overall matches), attached to the brief."""
        st = self.state
        if not self.kb_id:
            return ""
        try:
            hits, matched = get_kb_service().context_for(self.kb_id, f"{st.objective} {self.ctx.run.query}", st.wiki_pages)
        except KeyError:
            return ""
        if not hits:
            return ""
        kb_name = self.ctx.run.knowledge_base_name or "knowledge base"
        blocks = []
        for h in hits:
            src = self.ctx.add_source(
                KBService.chunk_url(self.kb_id, h.doc_id, h.chunk_index),
                f"{h.doc_name} · passage {h.chunk_index + 1}/{h.chunk_total}", h.text[:500], self.agent,
            )
            src.domain = f"kb · {kb_name}"
            src.read_in_full = True
            if src.id not in st.wiki_context:
                st.wiki_context.append(src.id)
            blocks.append(f"[{src.id}] {h.doc_name} — passage {h.chunk_index + 1}/{h.chunk_total}\n{h.text}")
        assigned = ", ".join(matched) if matched else "none matched — best passages for your objective"
        self.ctx.emit("wiki_context", self.agent, f"{len(hits)} wiki passages attached · pages: {assigned}"[:500],
                      pages=matched, sources=list(st.wiki_context))
        return (
            "\n<assigned_wiki_context>\n"
            f"The lead attached these passages from \"{kb_name}\" as background for your task "
            f"(pages assigned: {assigned}). They are already in your context — do not search for them again. "
            "Cite them by their S# ids like any source. Use `search_knowledge_base` only for wiki details that are "
            "missing here.\n\n" + "\n\n---\n\n".join(blocks) + "\n</assigned_wiki_context>\n"
        )

    def _near_duplicate(self, name: str, args: dict) -> tuple[tuple[str, str], str] | None:
        """An earlier successful search in this run whose wording is nearly the same (reworded repeat)."""
        toks = _qtokens(str(args.get("query", "")))
        if len(toks) < 2:
            return None
        best: tuple[float, tuple[str, str], str] | None = None
        for n, t, key, q in self.ctx.search_index:
            if n != name or key not in self.ctx.tool_cache:
                continue
            j = len(toks & t) / len(toks | t)
            if j >= NEAR_DUP and (best is None or j > best[0]):
                best = (j, key, q)
        return (best[1], best[2]) if best else None

    def _save_context(self, messages: list[dict[str, Any]], final: bool = False) -> None:
        """Persist the exact messages this subagent's model sees (prompt + tool results) for inspection."""
        st = self.state
        try:
            self.ctx.repo.save_json(self.ctx.run.id, f"context/{st.task_id}.json", {
                "task_id": st.task_id, "model": self.settings.worker_model, "status": st.status,
                "final": final, "used": self.used, "max_tool_calls": st.max_tool_calls,
                "tools": sorted(self.tool_names), "messages": messages,
            })
        except Exception:
            pass  # inspection only; never break the run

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
            today=today(self.ref), query=self.ctx.run.query, task_id=st.task_id, objective=st.objective,
            output_format=st.output_format, tool_guidance=st.tool_guidance, boundaries=st.boundaries,
            max_tool_calls=st.max_tool_calls,
            tool_names=", ".join(n for n in ("search_knowledge_base", "web_search", "fetch_url") if n in self.tool_names),
            knowledge_section=subagent_knowledge_section(self.ctx.run.knowledge_base_name if self.kb_id else None,
                                                         self.ctx.run.use_web),
            window_section=window_rules(self.ctx.run.query, self.ref),
        )
        wiki = self._wiki_context()
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system},
            *([{"role": "user", "content": wiki.strip()}] if wiki else []),
            {"role": "user", "content": "Begin. Plan briefly with `think`, then research in parallel."},
        ]
        self._save_context(messages)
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
                    max_completion_tokens=32000 if self.reasoning_effort == "high" else 20000,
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
                # Repeats of a search/URL already retrieved in this run, and fetches to hosts that keep failing,
                # are answered for free instead of spending budget.
                remaining = st.max_tool_calls - self.used
                coros, order, free = [], [], {}
                for c in calls:
                    name, a = c.function.name, _args(c.function.arguments)
                    if name in BUDGETED_TOOLS:
                        key = _cache_key(name, a)
                        if key and key in self.ctx.tool_cache:
                            free[c.id] = ("(Already retrieved earlier in this run — not charged to your budget.)\n\n"
                                          + self.ctx.tool_cache[key])
                            st.free_repeats += 1
                            continue
                        if name in ("web_search", "search_knowledge_base"):
                            near = self._near_duplicate(name, a)
                            if near:
                                free[c.id] = (f"(Nearly the same as the earlier search \"{near[1]}\" — returning those "
                                              "results, not charged. Rewording finds the same pages: change the source "
                                              "or the angle instead.)\n\n" + self.ctx.tool_cache[near[0]])
                                st.free_repeats += 1
                                continue
                        sites = _sites(str(a.get("query", ""))) if name == "web_search" else []
                        over = next((d for d in sites if self.site_counts.get(d, 0) >= self.site_limit), None)
                        if over:
                            free[c.id] = (f"Skipped (not charged): you already ran {self.site_counts[over]} site:{over} "
                                          "searches. Record what you found there — or \"checked " + over + ": nothing in "
                                          "the window\" — and move on to a different source.")
                            st.blocked_site_searches += 1
                            continue
                        host = urlparse(str(a.get("url", ""))).netloc.lower() if name == "fetch_url" else ""
                        if host and self.ctx.failed_hosts.get(host, 0) >= HOST_FAIL_LIMIT:
                            free[c.id] = (f"Skipped (not charged): fetches from {host} keep failing in this run. "
                                          "Use the search snippet or a different source.")
                            continue
                        if remaining <= 0:
                            order.append((c, None))
                            continue
                        remaining -= 1
                        self.used += 1
                        for d in sites:
                            self.site_counts[d] = self.site_counts.get(d, 0) + 1
                    order.append((c, len(coros)))
                    coros.append(self._dispatch(name, a))
                outputs = await asyncio.gather(*coros)  # parallel tool execution
                replies: list[tuple[str, str, bool]] = []  # (tool_call_id, content, charged call)
                for c in calls:
                    if c.function.name == "complete_task":
                        continue
                    if c.id in free:
                        replies.append((c.id, free[c.id], False))
                        continue
                    idx = next(i for cc, i in order if cc.id == c.id)
                    content = outputs[idx] if idx is not None else "Skipped: tool-call budget exhausted."
                    charged = idx is not None and c.function.name in BUDGETED_TOOLS
                    if charged:
                        a = _args(c.function.arguments)
                        key = _cache_key(c.function.name, a)
                        if content.startswith("ERROR:"):
                            if self.refunds < MAX_REFUNDS:
                                self.refunds += 1
                                self.used -= 1
                                st.refunded += 1
                                content += (f"\n(Refunded — this failed call was not charged; "
                                            f"{MAX_REFUNDS - self.refunds} refund(s) left.)")
                        elif key:
                            self.ctx.tool_cache[key] = content
                            if c.function.name in ("web_search", "search_knowledge_base"):
                                self.ctx.search_index.append(
                                    (c.function.name, _qtokens(str(a.get("query", ""))), key, str(a.get("query", ""))))
                    replies.append((c.id, content, charged))
                for call_id, content, charged in replies:
                    if charged:
                        content += f"\n\n[budget: {self.used}/{st.max_tool_calls} tool calls used]"
                    messages.append({"role": "tool", "tool_call_id": call_id, "content": content})
                st.budget_used = self.used
                if self.used >= st.max_tool_calls:
                    messages.append({"role": "user", "content": "Tool budget reached. Call `complete_task` now."})
                self._save_context(messages)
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
                messages += [{"role": "user", "content": "Finish now: call complete_task."}, llm.assistant_message(msg)]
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
        self._save_context(messages, final=True)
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
