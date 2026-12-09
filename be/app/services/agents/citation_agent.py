"""CitationAgent: attributes claims in the draft report to specific sources."""
from __future__ import annotations

import re

from app.core import llm
from app.core.config import get_settings
from app.models.schemas import Phase
from app.services.run_context import RunContext

from .prompts import CITATION_SYSTEM, report_window_rules, run_date

_MARKER = re.compile(r"\[(S\d+(?:\s*[,;]\s*S\d+)*)\]")


class CitationAgent:
    def __init__(self, ctx: RunContext):
        self.ctx = ctx
        self.agent = "citation"

    def _catalogue(self) -> str:
        run = self.ctx.run
        used = {sid for st in run.subagents for f in st.findings for sid in f.source_ids}
        rows = [s for s in run.sources if s.id in used or s.read_in_full]
        return "\n".join(f"{s.id} | {s.domain} | {s.title[:120]} | {s.snippet[:240]}" for s in rows)

    def _findings(self) -> str:
        return "\n".join(
            f"- {f.claim} [{', '.join(f.source_ids)}]"
            for st in self.ctx.run.subagents for f in st.findings if f.source_ids
        )

    async def cite(self, draft: str) -> str:
        ctx, s = self.ctx, get_settings()
        ctx.set_phase(Phase.citations)
        ctx.emit("agent_start", self.agent, f"role=citation model={s.citation_model}", role="citation")
        try:
            msg = await llm.chat(
                ctx, self.agent, s.citation_model,
                [
                    {"role": "system", "content": CITATION_SYSTEM + report_window_rules(self.ctx.run.query, run_date(self.ctx.run))},
                    {"role": "user", "content": f"REPORT:\n{draft}\n\nFINDINGS (claim [source ids]):\n{self._findings()}"
                                                f"\n\nSOURCE CATALOGUE (id | domain | title | snippet):\n{self._catalogue()}"},
                ],
                reasoning_effort="low", max_completion_tokens=24000,
            )
            cited = (msg.content or "").strip()
            cited = re.sub(r"^```(?:markdown)?\s*|\s*```$", "", cited)
            cited = re.sub(r"^\s*REPORT:\s*", "", cited)  # model sometimes echoes the prompt label
            # Guard against the agent truncating / rewriting the report.
            if len(_MARKER.sub("", cited)) < 0.8 * len(draft):
                ctx.emit("note", self.agent, "citation output looked truncated; keeping uncited draft")
                ctx.run.errors_recovered += 1
                cited = draft
        except Exception as e:
            ctx.emit("agent_error", self.agent, f"{type(e).__name__}: {str(e)[:200]}")
            ctx.run.errors_recovered += 1
            cited = draft
        final = self._render(cited)
        ctx.emit("agent_end", self.agent,
                 f"{ctx.run.citations_count} citations · {ctx.run.cited_sources} sources", status="done")
        return final

    def _render(self, text: str) -> str:
        """Map S-ids → sequential [n] links and append a numbered Sources list."""
        run = self.ctx.run
        numbers: dict[str, int] = {}
        total = 0

        def repl(m: re.Match) -> str:
            nonlocal total
            out = []
            for sid in re.split(r"\s*[,;]\s*", m.group(1)):
                src = self.ctx.source_by_id(sid)
                if not src:
                    continue
                if src.id not in numbers:
                    numbers[src.id] = len(numbers) + 1
                    src.cited = True
                    src.citation_number = numbers[src.id]
                total += 1
                out.append(f"[\\[{numbers[src.id]}\\]]({src.url})")
            return "".join(out)

        body = _MARKER.sub(repl, text)
        run.citations_count = total
        run.cited_sources = len(numbers)
        if numbers:
            refs = sorted(numbers.items(), key=lambda kv: kv[1])
            lines = ["", "## Sources", ""]
            for sid, n in refs:
                src = self.ctx.source_by_id(sid)
                title = (src.title or src.url).replace("[", "(").replace("]", ")")
                lines.append(f"{n}. [{title}]({src.url}) — {src.domain}")
            body += "\n" + "\n".join(lines)
        return body
