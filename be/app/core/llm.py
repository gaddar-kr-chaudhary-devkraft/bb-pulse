"""Thin async wrapper around Azure OpenAI (v1 API) with retries and tracing."""
from __future__ import annotations

import asyncio
import time
from typing import TYPE_CHECKING, Any, Optional

import openai
from openai import AsyncOpenAI

from .config import get_settings

if TYPE_CHECKING:
    from app.services.run_context import RunContext

_RETRYABLE = (
    openai.APIConnectionError,
    openai.APITimeoutError,
    openai.RateLimitError,
    openai.InternalServerError,
)

_client: Optional[AsyncOpenAI] = None


def get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        s = get_settings()
        _client = AsyncOpenAI(
            base_url=s.openai_base_url,
            api_key=s.azure_openai_api_key,
            timeout=s.llm_timeout_s,
            max_retries=0,
        )
    return _client


async def _with_retries(fn, attempts: int = 4):
    delay = 2.0
    for i in range(attempts):
        try:
            return await fn()
        except _RETRYABLE:
            if i == attempts - 1:
                raise
            await asyncio.sleep(delay)
            delay *= 2


async def chat(
    ctx: "RunContext",
    agent: str,
    model: str,
    messages: list[dict[str, Any]],
    tools: Optional[list[dict]] = None,
    tool_choice: Any = None,
    reasoning_effort: str = "medium",
    max_completion_tokens: int = 16000,
    response_format: Optional[dict] = None,
):
    """One chat-completions call; records an `llm_call` trace event + token usage."""
    kwargs: dict[str, Any] = dict(
        model=model,
        messages=messages,
        reasoning_effort=reasoning_effort,
        max_completion_tokens=max_completion_tokens,
    )
    if tools:
        kwargs["tools"] = tools
        kwargs["parallel_tool_calls"] = True
        if tool_choice is not None:
            kwargs["tool_choice"] = tool_choice
    if response_format:
        kwargs["response_format"] = response_format

    t0 = time.monotonic()
    resp = await _with_retries(lambda: get_client().chat.completions.create(**kwargs))
    latency = time.monotonic() - t0
    u = resp.usage
    ctx.record_llm(agent, model, "chat", u.prompt_tokens if u else 0, u.completion_tokens if u else 0, latency)
    return resp.choices[0].message


async def responses_web_search(ctx: "RunContext", agent: str, model: str, prompt: str):
    """Responses API call with Azure's built-in web_search tool."""
    t0 = time.monotonic()
    resp = await _with_retries(
        lambda: get_client().responses.create(
            model=model,
            input=prompt,
            tools=[{"type": "web_search"}],
            reasoning={"effort": "low"},
        )
    )
    latency = time.monotonic() - t0
    u = resp.usage
    ctx.record_llm(agent, model, "web_search", u.input_tokens if u else 0, u.output_tokens if u else 0, latency)
    return resp


def assistant_message(msg) -> dict[str, Any]:
    """Serialize an assistant message (with tool calls) for re-submission."""
    out: dict[str, Any] = {"role": "assistant", "content": msg.content or ""}
    if msg.tool_calls:
        out["tool_calls"] = [
            {"id": c.id, "type": "function", "function": {"name": c.function.name, "arguments": c.function.arguments}}
            for c in msg.tool_calls
        ]
    return out
