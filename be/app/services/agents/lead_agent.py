"""LeadResearcher: plans, saves plan to memory, spawns parallel subagent batches, iterates, synthesizes."""
from __future__ import annotations

import asyncio
import json
import re
from typing import Any

from app.core import llm
from app.core.config import get_settings
from app.models.schemas import Phase, Plan, SubagentState
from app.services.run_context import RunContext

from app.services.kb.kb_service import get_kb_service

from .prompts import (CATEGORIES, EFFORT_PROFILES, LEAD_SYSTEM, LEAD_TOOLS, SYNTHESIS_SYSTEM, lead_knowledge_section,
                      report_window_rules, run_date, today, window_rules)
from .subagent import Subagent


def _slug(s: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:40] or "task"


class LeadAgent:
    def __init__(self, ctx: RunContext):
        self.ctx = ctx
        self.settings = get_settings()
        self.profile = EFFORT_PROFILES[ctx.run.effort.value]
        self.agent = "lead"

    # ------------------------------------------------------------ research loop
    async def research(self) -> None:
        run, p = self.ctx.run, self.profile
        self.ctx.emit("agent_start", self.agent,
                      f"role=lead model={self.settings.lead_model} effort={run.effort.value}", role="lead")
        system = LEAD_SYSTEM.format(
            today=today(run_date(run)), effort_guidance=p["guidance"], max_subagents=p["max_subagents"],
            max_batches=p["max_batches"], max_tool_calls=p["max_tool_calls"],
            knowledge_section=self._knowledge_section(),
        )
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": system},
            {"role": "user", "content": f"User research question:\n\n{run.query}\n\nEffort setting: {run.effort.value}."
                                        f"{window_rules(run.query, run_date(run))}"},
        ]
        done = False
        for turn in range(self.settings.max_lead_turns):
            msg = await llm.chat(
                self.ctx, self.agent, self.settings.lead_model, messages,
                tools=LEAD_TOOLS, reasoning_effort=p["lead_reasoning"], max_completion_tokens=32000 if p["lead_reasoning"] == "high" else 20000,
            )
            if msg.content:
                self.ctx.emit("thought", self.agent, msg.content[:1500])
            if not msg.tool_calls:
                messages.append({"role": "assistant", "content": msg.content or ""})
                if run.batches == 0:
                    messages.append({"role": "user", "content": "Proceed using the tools: save_plan, then run_subagents."})
                    continue
                break
            messages.append(llm.assistant_message(msg))
            for call in msg.tool_calls:
                name = call.function.name
                try:
                    args = json.loads(call.function.arguments or "{}")
                except json.JSONDecodeError:
                    args = {}
                result = await self._dispatch(name, args)
                messages.append({"role": "tool", "tool_call_id": call.id, "content": result})
                if name == "complete_research" and run.batches > 0:
                    done = True
            if done:
                break

        if run.batches == 0:
            # Guardrail: lead never delegated — run a single default subagent so the user still gets an answer.
            self.ctx.emit("note", self.agent, "lead did not delegate; running a default subagent")
            await self._run_batch([{
                "task_id": "general-research", "category": "general", "objective": run.query,
                "output_format": "Dense summary plus specific findings with source ids.",
                "tool_guidance": ("Search the knowledge base first, then " if run.knowledge_base_id else "")
                                 + ("start with broad web searches, then read primary sources." if run.use_web else "use only the knowledge base."),
                "boundaries": "None.", "max_tool_calls": min(10, p["max_tool_calls"]),
            }])
        self.ctx.emit("agent_end", self.agent, f"research loop finished · batches={run.batches}")

    def _knowledge_section(self) -> str:
        run = self.ctx.run
        if not run.knowledge_base_id:
            return ""
        kb = get_kb_service().get(run.knowledge_base_id)
        if not kb:
            return ""
        docs = [f"{d.name} ({d.kind}, {d.chars:,} chars)" for d in kb.documents]
        return lead_knowledge_section(kb.name, kb.description, docs, run.use_web)

    async def _dispatch(self, name: str, args: dict) -> str:
        run = self.ctx.run
        if name == "think":
            self.ctx.emit("tool_call", self.agent, "think · 0s")
            self.ctx.emit("thought", self.agent, str(args.get("thought", ""))[:1500])
            return "Noted."
        if name == "save_plan":
            self.ctx.emit("tool_start", self.agent, "save_plan")
            plan = Plan(
                query_type=str(args.get("query_type", "fact")),
                rationale=str(args.get("rationale", "")),
                approach=str(args.get("approach", "")),
                planned_subagents=int(args.get("planned_subagents", 1) or 1),
                subtasks=[str(s) for s in args.get("subtasks", []) or []],
            )
            run.plan = plan
            run.query_type = plan.query_type
            self.ctx.repo.save_json(run.id, "plan.json", plan.model_dump())  # memory
            self.ctx.emit("plan", self.agent, f"{plan.query_type}: {plan.approach}", **plan.model_dump())
            self.ctx.emit("tool_call", self.agent, "save_plan · 0s")
            return "Plan saved to memory."
        if name == "run_subagents":
            if run.batches >= self.profile["max_batches"]:
                return (f"Batch limit ({self.profile['max_batches']}) reached for effort '{run.effort.value}'. "
                        "Call complete_research now.")
            briefs = args.get("briefs") or []
            if not briefs:
                return "No briefs provided."
            return await self._run_batch(briefs)
        if name == "complete_research":
            if run.batches == 0:
                return "You have not run any subagents yet. Delegate research with run_subagents first."
            self.ctx.emit("tool_call", self.agent, f"complete_research · {str(args.get('reason', ''))[:200]}")
            return "Research complete. Handing off to synthesis."
        return f"Unknown tool {name}"

    async def _run_batch(self, briefs: list[dict]) -> str:
        run, p = self.ctx.run, self.profile
        if run.phase != Phase.research:
            self.ctx.set_phase(Phase.research)
        run.batches += 1
        batch_no = run.batches
        # Follow-up batches only close gaps: at most half the subagents and half the per-agent budget.
        follow_up = batch_no > 1
        max_agents = max(1, p["max_subagents"] // 2) if follow_up else p["max_subagents"]
        max_calls = max(3, p["max_tool_calls"] // 2) if follow_up else p["max_tool_calls"]
        dropped = max(0, len(briefs) - max_agents)
        briefs = briefs[:max_agents]

        states: list[SubagentState] = []
        existing = {s.task_id for s in run.subagents}
        for b in briefs:
            tid = _slug(str(b.get("task_id") or b.get("objective", "task")))
            base, i = tid, 2
            while tid in existing:
                tid, i = f"{base}-{i}", i + 1
            existing.add(tid)
            cat = str(b.get("category", "general"))
            st = SubagentState(
                task_id=tid,
                category=cat if cat in CATEGORIES else "general",
                objective=str(b.get("objective", "")),
                output_format=str(b.get("output_format", "")),
                tool_guidance=str(b.get("tool_guidance", "")),
                boundaries=str(b.get("boundaries", "")),
                wiki_pages=[str(p) for p in (b.get("wiki_pages") or []) if str(p).strip()][:4] if run.knowledge_base_id else [],
                batch=batch_no,
                max_tool_calls=max(2, min(int(b.get("max_tool_calls", 10) or 10), max_calls)),
            )
            run.subagents.append(st)
            states.append(st)

        self.ctx.emit("tool_start", self.agent, f"run_subagents {len(states)} briefs")
        self.ctx.emit("batch_start", self.agent, f"batch {batch_no}: " + ", ".join(s.task_id for s in states),
                      batch=batch_no, task_ids=[s.task_id for s in states])

        sem = asyncio.Semaphore(self.settings.max_parallel_subagents)

        async def _go(st: SubagentState):
            async with sem:
                return await Subagent(self.ctx, st, p["worker_reasoning"]).run()

        await asyncio.gather(*(_go(s) for s in states))
        self.ctx.emit("batch_end", self.agent, f"batch {batch_no} complete", batch=batch_no)
        self.ctx.checkpoint(force=True)

        # Condensed results back to the lead (full outputs live in artifacts/).
        parts = []
        if dropped:
            parts.append(f"NOTE: {dropped} brief(s) dropped — max {max_agents} subagents in this batch.")
        for st in states:
            fl = "\n".join(f"  - ({f.confidence}) {f.claim} [{', '.join(f.source_ids) or 'no source'}]"
                           for f in st.findings[:15])
            parts.append(
                f"### {st.task_id} — status: {st.status}, tool calls: {len(st.tool_calls)}/{st.max_tool_calls}, "
                f"artifact: artifacts/{st.task_id}.json\nSummary: {st.summary or st.error or '(none)'}\n"
                f"Findings:\n{fl or '  (none)'}\nGaps: {'; '.join(st.gaps) or 'none reported'}"
            )
        remaining = p["max_batches"] - run.batches
        parts.append(f"\nBatches used: {run.batches}/{p['max_batches']} (remaining: {remaining}). "
                     "Evaluate gaps; run another targeted batch only if material gaps remain, else complete_research.")
        return "\n\n".join(parts)

    # --------------------------------------------------------------- synthesis
    def evidence_block(self) -> str:
        """Built from memory (plan + subagent artifacts), not from the lead's possibly-truncated context."""
        run = self.ctx.run
        plan = self.ctx.repo.load_json(run.id, "plan.json") or {}
        lines = [f"Research plan (from memory): {json.dumps(plan, ensure_ascii=False)}", ""]
        for st in run.subagents:
            if st.status == "failed" and not st.findings:
                continue
            lines.append(f"## Subagent {st.task_id} ({st.category})\nObjective: {st.objective}\nSummary: {st.summary}")
            for f in st.findings:
                lines.append(f"- ({f.confidence}) {f.claim} [{', '.join(f.source_ids)}]")
            if st.gaps:
                lines.append("Gaps: " + "; ".join(st.gaps))
            lines.append("")
        return "\n".join(lines)

    async def synthesize(self) -> str:
        self.ctx.set_phase(Phase.synthesis)
        self.ctx.emit("synthesis_start", self.agent, f"synthesizing from {len(self.ctx.run.subagents)} subagents")
        msg = await llm.chat(
            self.ctx, self.agent, self.settings.lead_model,
            [
                {"role": "system", "content": SYNTHESIS_SYSTEM.format(today=today(run_date(self.ctx.run)))
                                              + window_rules(self.ctx.run.query, run_date(self.ctx.run))
                                              + report_window_rules(self.ctx.run.query, run_date(self.ctx.run))},
                {"role": "user", "content": f"User question:\n{self.ctx.run.query}\n\nEvidence:\n{self.evidence_block()}"},
            ],
            reasoning_effort=self.profile.get("synthesis_reasoning", "medium"),
            max_completion_tokens=48000 if self.profile.get("synthesis_reasoning") == "high" else 32000,
        )
        report = (msg.content or "").strip()
        self.ctx.emit("synthesis_end", self.agent, f"draft report · {len(report)} chars")
        return report
