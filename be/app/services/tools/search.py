"""Web search tool. Providers: Azure built-in web_search (Responses API) or keyless ddgs."""
from __future__ import annotations

import asyncio
import json
import re
from typing import TYPE_CHECKING

from app.core import llm
from app.core.config import get_settings

if TYPE_CHECKING:
    from app.services.run_context import RunContext

MAX_RESULTS = 8

_SEARCH_PROMPT = """Use web search to find the most relevant, authoritative pages for this query:

QUERY: {query}

Return ONLY a JSON object (no prose, no markdown fences) of the form:
{{"results": [{{"title": "...", "url": "https://...", "snippet": "2-3 sentence factual summary of what this page says relevant to the query, including key numbers/dates"}}]}}
Return up to {n} distinct results. Prefer primary sources (official docs, vendors, regulators, papers) over SEO content farms. Only include URLs that actually appeared in your search results."""


def _extract_json(text: str) -> dict:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", text, re.S)
        if m:
            try:
                return json.loads(m.group(0))
            except json.JSONDecodeError:
                pass
    return {}


async def _azure_search(ctx: "RunContext", agent: str, query: str) -> list[dict]:
    s = get_settings()
    resp = await llm.responses_web_search(ctx, agent, s.search_model, _SEARCH_PROMPT.format(query=query, n=MAX_RESULTS))
    results: list[dict] = []
    seen: set[str] = set()
    data = _extract_json(resp.output_text or "")
    for r in data.get("results", []) or []:
        url = (r.get("url") or "").strip()
        if url.startswith("http") and url not in seen:
            seen.add(url)
            results.append({"title": r.get("title", ""), "url": url, "snippet": r.get("snippet", "")})
    # Also harvest url_citation annotations the tool attached.
    for item in resp.output or []:
        if getattr(item, "type", "") != "message":
            continue
        for part in getattr(item, "content", []) or []:
            for a in getattr(part, "annotations", None) or []:
                url = getattr(a, "url", None)
                if url and url not in seen:
                    seen.add(url)
                    results.append({"title": getattr(a, "title", "") or "", "url": url, "snippet": ""})
    if not results:
        for url in re.findall(r"https?://[^\s\"'<>)\]]+", resp.output_text or ""):
            if url not in seen:
                seen.add(url)
                results.append({"title": "", "url": url, "snippet": ""})
    return results[:MAX_RESULTS]


def _ddgs_sync(query: str) -> list[dict]:
    from ddgs import DDGS

    last_err: Exception | None = None
    for backend in ("google", "yahoo", "bing", "brave"):
        try:
            rows = DDGS().text(query, max_results=MAX_RESULTS, backend=backend)
            if rows:
                return [{"title": r.get("title", ""), "url": r.get("href", ""), "snippet": r.get("body", "")} for r in rows]
        except Exception as e:  # try next backend
            last_err = e
    if last_err:
        raise last_err
    return []


async def web_search(ctx: "RunContext", agent: str, query: str) -> list[dict]:
    provider = get_settings().search_provider.lower()
    if provider == "ddgs":
        return await asyncio.to_thread(_ddgs_sync, query)
    try:
        return await _azure_search(ctx, agent, query)
    except Exception:
        # Deterministic fallback so one provider outage doesn't kill the subagent.
        return await asyncio.to_thread(_ddgs_sync, query)
