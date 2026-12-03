"""LLM-as-judge evaluation with the rubric from the article (single call, 0.0-1.0 scores + pass/fail)."""
from __future__ import annotations

import json
import re

from app.core import llm
from app.core.config import get_settings
from app.models.schemas import Evaluation
from app.services.run_context import RunContext

from .prompts import JUDGE_SYSTEM

CRITERIA = ["factual_accuracy", "citation_accuracy", "completeness", "source_quality", "tool_efficiency"]


async def evaluate(ctx: RunContext, reference: str | None = None, must_include: list[str] | None = None) -> Evaluation:
    run, s = ctx.run, get_settings()
    cited = [src for src in run.sources if src.cited]
    sources = "\n".join(f"[{src.citation_number}] {src.domain} | {src.title[:120]} | {src.snippet[:300]}" for src in cited)
    findings = "\n".join(f"- {f.claim} [{', '.join(f.source_ids)}]" for st in run.subagents for f in st.findings)
    stats = (f"subagents={len(run.subagents)}, tool_calls={run.tool_calls}, query_type={run.query_type}, "
             f"effort={run.effort.value}")
    ref_block = f"\n\nREFERENCE ANSWER:\n{reference}" if reference else ""
    facts_block = ("\n\nREQUIRED FACTS:\n" + "\n".join(f"- {f}" for f in must_include)) if must_include else ""
    ctx.emit("agent_start", "judge", f"role=judge model={s.worker_model}", role="judge")
    msg = await llm.chat(
        ctx, "judge", s.worker_model,
        [
            {"role": "system", "content": JUDGE_SYSTEM},
            {"role": "user", "content": f"QUESTION:\n{run.query}\n\nRUN STATS: {stats}\n\nREPORT:\n{run.report}\n\n"
                                        f"CITED SOURCES:\n{sources}\n\nSUBAGENT FINDINGS:\n{findings[:30000]}{ref_block}{facts_block}"},
        ],
        reasoning_effort="low", max_completion_tokens=6000,
        response_format={"type": "json_object"},
    )
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", (msg.content or "").strip())
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", text, re.S)
        data = json.loads(m.group(0)) if m else {}
    scores = {k: float(data.get(k, 0) or 0) for k in CRITERIA}
    overall = float(data.get("overall") or (sum(scores.values()) / len(scores)))
    ref_match = data.get("reference_match") if reference else None
    raw_facts = data.get("facts") or {}
    facts: dict[str, bool] = {}
    for f in must_include or []:
        # tolerate small key drift from the judge
        hit = raw_facts.get(f)
        if hit is None:
            hit = next((v for k, v in raw_facts.items() if k.strip().lower() == f.strip().lower()), False)
        facts[f] = bool(hit)
    recall = (sum(facts.values()) / len(facts)) if facts else None
    ev = Evaluation(
        scores=scores, overall=round(overall, 2), passed=bool(data.get("pass", overall >= 0.7)),
        notes=str(data.get("notes", "")),
        reference_match=round(float(ref_match), 2) if isinstance(ref_match, (int, float)) else None,
        facts=facts, fact_recall=round(recall, 2) if recall is not None else None,
    )
    ctx.emit("evaluation", "judge", f"overall={ev.overall} pass={ev.passed}", **ev.model_dump())
    return ev
