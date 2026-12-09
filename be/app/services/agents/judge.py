"""LLM-as-judge evaluation with the rubric from the article (single call, 0.0-1.0 scores + pass/fail)."""
from __future__ import annotations

import json
import re

from app.core import llm
from app.core.config import get_settings
from app.models.schemas import Evaluation
from app.services.run_context import RunContext

from .prompts import EFFORT_PROFILES, JUDGE_SYSTEM, run_date, time_window

CRITERIA = ["factual_accuracy", "citation_accuracy", "completeness", "source_quality", "tool_efficiency"]


def _run_stats(run) -> str:
    """Facts about how the run used its tools, so tool_efficiency is judged on evidence, not guesswork."""
    p = EFFORT_PROFILES.get(run.effort.value, {})
    calls = [c for st in run.subagents for c in st.tool_calls]
    failed = sum(c.status == "error" for c in calls)
    seen, dupes = set(), 0
    for c in calls:
        key = (c.kind, " ".join(c.label.lower().split()))
        dupes += key in seen
        seen.add(key)
    cited = sum(s.cited for s in run.sources)
    charged = sum(st.budget_used if st.budget_used is not None else len(st.tool_calls) for st in run.subagents)
    refunded = sum(st.refunded for st in run.subagents)
    free = sum(st.free_repeats + st.blocked_site_searches for st in run.subagents)
    lines = [
        f"- effort={run.effort.value}; limits: up to {p.get('max_subagents')} subagents/batch, "
        f"{p.get('max_batches')} batch(es), {p.get('max_tool_calls')} tool calls/subagent",
        f"- query_type (lead's classification)={run.query_type}; planned subtasks="
        f"{len(run.plan.subtasks) if run.plan else 0}; batches used={run.batches}",
        f"- tool calls: executed={len(calls)}, charged to budgets={charged}, failed={failed} "
        f"(of which refunded={refunded}), exact duplicates={dupes}",
        f"- repeats/reworded searches and over-limit site searches answered for free (not executed)={free}",
        f"- sources: retrieved={len(run.sources)}, cited in report={cited}",
        "- per subagent (batch · used/budget · findings · status):",
    ]
    for st in run.subagents:
        used = st.budget_used if st.budget_used is not None else len(st.tool_calls)
        lines.append(f"  - b{st.batch} {st.task_id}: {used}/{st.max_tool_calls} charged ({len(st.tool_calls)} executed), "
                     f"{len(st.findings)} findings, {st.status}")
    if run.plan and run.plan.subtasks:
        lines.append("- plan subtasks: " + " | ".join(t[:120] for t in run.plan.subtasks))
    return "\n".join(lines)


async def evaluate(ctx: RunContext, reference: str | None = None, must_include: list[str] | None = None) -> Evaluation:
    run, s = ctx.run, get_settings()
    cited = [src for src in run.sources if src.cited]
    sources = "\n".join(f"[{src.citation_number}] {src.domain} | {src.title[:120]} | {src.snippet[:300]}" for src in cited)
    findings = "\n".join(f"- {f.claim} [{', '.join(f.source_ids)}]" for st in run.subagents for f in st.findings)
    stats = _run_stats(run)
    ref = run_date(run)
    w = time_window(run.query, ref)
    window_block = (f"\n\nRUN DATE: {ref.isoformat()} (the day the research ran; judge every relative date against it, "
                    f"not against today)")
    if w:
        window_block += f"\nTIME WINDOW: {w[0]} to {w[1]} inclusive (from \"{w[2]}\" in the question, relative to the run date)"
    ref_block = f"\n\nREFERENCE ANSWER:\n{reference}" if reference else ""
    facts_block = ("\n\nREQUIRED FACTS:\n" + "\n".join(f"- {f}" for f in must_include)) if must_include else ""
    ctx.emit("agent_start", "judge", f"role=judge model={s.worker_model}", role="judge")
    msg = await llm.chat(
        ctx, "judge", s.worker_model,
        [
            {"role": "system", "content": JUDGE_SYSTEM},
            {"role": "user", "content": f"QUESTION:\n{run.query}{window_block}\n\nRUN STATS:\n{stats}\n\nREPORT:\n{run.report}\n\n"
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
    # Overall is the mean of the five criteria, so it always matches the bars shown in the UI.
    overall = sum(scores.values()) / len(scores)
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
