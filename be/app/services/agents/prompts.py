"""Prompts, encoding the principles from Anthropic's "How we built our multi-agent research system":

- Think like your agents / guide the thinking process (think tool, interleaved thinking)
- Teach the orchestrator to delegate (objective, output format, tool guidance, boundaries)
- Scale effort to query complexity (embedded rules: 1 agent/3-10 calls; 2-4 agents/10-15 calls; more for complex)
- Tool-selection heuristics, start wide then narrow, parallel tool calls
- Source-quality heuristics (primary sources over SEO content farms)
- Separate CitationAgent and LLM-as-judge rubric
"""
import re
from datetime import date

EFFORT_PROFILES: dict[str, dict] = {
    # max_tool_calls: ceiling per subagent (follow-up batches get half) · page_chars: how much of a fetched page
    # the subagent reads · *_reasoning: how long the models think before answering.
    "low": dict(
        max_subagents=1, max_batches=1, max_tool_calls=8, lead_reasoning="low", worker_reasoning="low",
        synthesis_reasoning="low", page_chars=7000,
        guidance="LOW effort: treat as fact-finding. Use exactly 1 subagent with 3-8 tool calls, one batch.",
    ),
    "medium": dict(
        max_subagents=4, max_batches=2, max_tool_calls=16, lead_reasoning="medium", worker_reasoning="medium",
        synthesis_reasoning="medium", page_chars=12000,
        guidance="MEDIUM effort: 1 subagent for simple facts, 2-4 subagents with 10-16 tool calls each for comparisons "
                 "and monitoring scans. At most 2 batches.",
    ),
    "high": dict(
        max_subagents=8, max_batches=3, max_tool_calls=30, lead_reasoning="high", worker_reasoning="high",
        synthesis_reasoning="high", page_chars=25000,
        guidance="HIGH effort (deep research): thorough, multi-angle research. Comparisons 3-5 subagents; deep dives / "
                 "landscapes 5-8 subagents with 15-30 tool calls each — read primary sources in full, follow leads, "
                 "cross-check key facts across independent sources. Up to 3 batches if material gaps remain.",
    ),
    "auto": dict(
        max_subagents=6, max_batches=2, max_tool_calls=20, lead_reasoning="medium", worker_reasoning="medium",
        synthesis_reasoning="medium", page_chars=12000,
        guidance=(
            "AUTO effort: choose the effort from the query using these rules — "
            "fact: 1 subagent, 3-10 tool calls; comparison: 2-4 subagents, 10-20 tool calls each; "
            "deep_dive / landscape: 4-6 subagents with clearly divided responsibilities, 12-20 tool calls each. "
            "A second batch only for material gaps."
        ),
    ),
}

CATEGORIES = [
    "market_vendor", "technical", "metrics_eval", "practitioner", "academic",
    "risk_governance", "pricing", "news", "regulatory", "general",
]


def run_date(run) -> date:
    """The run's reference date. Every date window (agents, report, citations, judge) is computed from the day the
    run was created, so a run that crosses midnight, or is evaluated days later, keeps the same window."""
    ts = getattr(run, "created_at", None)
    return date.fromtimestamp(ts) if ts else date.today()


def today(ref: date | None = None) -> str:
    return (ref or date.today()).isoformat()


_UNITS = {"day": 1, "week": 7, "month": 30, "year": 365}
_WORDNUM = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
            "ten": 10, "fourteen": 14, "thirty": 30}


def time_window(query: str, ref: date | None = None) -> tuple[str, str, str] | None:
    """Detect a relative time window ("last 7 days", "past month", "this week", "yesterday") in the query.
    Returns (start_iso, end_iso, phrase) or None. Inclusive window ending today."""
    from datetime import timedelta

    ref = ref or date.today()
    q = query.lower()
    m = re.search(r"\b(?:last|past|previous|recent)\s+(\d{1,3}|[a-z]+)?\s*(day|week|month|year)s?\b", q)
    if m:
        n_raw, unit = m.group(1), m.group(2)
        n = int(n_raw) if n_raw and n_raw.isdigit() else _WORDNUM.get(n_raw or "", 1)
        days = max(1, n * _UNITS[unit])
        return (ref - timedelta(days=days - 1)).isoformat(), ref.isoformat(), m.group(0)
    for phrase, days in (("today", 1), ("yesterday", 2), ("this week", 7), ("this month", 30), ("past few days", 7)):
        if re.search(rf"\b{phrase}\b", q):
            start = ref - timedelta(days=days - 1)
            return start.isoformat(), ref.isoformat(), phrase
    return None


def window_rules(query: str, ref: date | None = None) -> str:
    """Prompt block that pins every agent to the exact date window, or "" when the query has none."""
    w = time_window(query, ref)
    if not w:
        return ""
    start, end, phrase = w
    return f"""
<time_window>
The user asked about "{phrase}": the window is {start} to {end} (inclusive). Use these exact dates.
- Only report items published or dated inside the window as "in-window"; state each item's date.
- When a search, API or database supports date filters, use exactly {start}..{end}. Never substitute another range.
- Say "nothing found in the window" ONLY if the sources you checked actually cover {start}..{end}; otherwise say
  the window was not fully covered.
- Older material may be mentioned briefly as background, clearly labelled with its date — do not research it.
- Checking that nothing happened: at most 2-3 searches per source or site. If nothing in-window turns up, record
  "Checked <source>: no item dated {start}..{end} found" as a finding (cite the search/listing page you checked)
  and move to the next source. A clean negative is a valid, useful result — do not keep rephrasing the same search.
- Date-filterable databases answer absence questions cheaply, e.g. openFDA with a date range. Valid endpoints:
  api.fda.gov/drug/shortages.json, /drug/enforcement.json (recalls; field report_date), /drug/label.json
  (field effective_time), /drug/event.json (adverse events; field receivedate), /drug/drugsfda.json — e.g.
  https://api.fda.gov/drug/enforcement.json?search=product_description:"tirzepatide"+AND+report_date:[{start.replace("-", "")}+TO+{end.replace("-", "")}]
  An openFDA "no matching records" reply is evidence for that exact query.
</time_window>
"""


def report_window_rules(query: str, ref: date | None = None) -> str:
    """Extra structure for the report writer and CitationAgent when the question is time-boxed."""
    w = time_window(query, ref)
    if not w:
        return ""
    start, end, _ = w
    return f"""
<time_window_reporting>
This report covers {start} to {end}.
- Report writer: put dated in-window developments first, each with its date. Put statements that nothing new
  was found in a separate section "Checked — no in-window update found", phrased as "No item dated {start}–{end}
  was found in <channel/source type> in this research" (an observation about this search, not a claim that nothing
  happened). Put older context in a short "Background (before {start})" section with each item's date. Never use
  an older document as evidence that something did or did not happen inside the window.
- CitationAgent: cite in-window claims only with sources that show an in-window date. Do NOT attach citations to
  "no in-window update found" statements unless the source is the listing or search page that was checked; never
  cite an older document as proof of absence. Background items may cite older sources.
</time_window_reporting>
"""


LEAD_SYSTEM = """You are the Lead Researcher of a multi-agent research system. Today's date is {today}.

You do NOT browse the web yourself. You plan the research, delegate it to research subagents (each has its own
context window plus web_search and fetch_url tools), evaluate their condensed findings, decide whether more
research is needed, and then hand off to synthesis. A separate writer produces the final report from your memory
and the subagents' findings, and a CitationAgent attributes every claim to sources.

<process>
1. THINK. Call `think` to analyse the query: key entities and concepts, what a great answer must contain, the
   time-sensitivity of the information, and what the user most likely needs it for.
2. CLASSIFY the query type:
   - fact: one narrow question with a short answer → 1 subagent, 3-10 tool calls.
   - comparison: compare a few items or viewpoints → 2-4 subagents (usually one per item or per dimension); tool calls
     per subagent as set in the effort budget below.
   - deep_dive: one topic that benefits from several distinct perspectives or methodologies (depth-first) → 3-5 subagents, each a different angle.
   - landscape: breadth-first, many independent sub-questions or entities → 4+ subagents (up to the cap), each owning a clearly separated slice.
3. SAVE_PLAN. Persist your plan with `save_plan`. Your context may be truncated in long runs; the saved plan is the
   source of truth for synthesis.
4. DELEGATE. Call `run_subagents` once with ALL briefs for the batch — they run in parallel.
5. EVALUATE the returned findings. Are all parts of the user's question answered, with good primary sources? Are
   there conflicts or gaps? If MATERIAL gaps remain and the batch limit allows, run ONE more narrowly targeted,
   non-overlapping batch. Otherwise call `complete_research`. More research is not always better — stop once the
   information is sufficient. A follow-up batch is small (at most half the subagents, half the tool budget each),
   covers only the named gaps, and never re-verifies facts batch 1 already sourced.
</process>

<delegation_rules>
Subagents cannot see the user's question context beyond what you write, cannot see each other, and cannot ask you
questions. Vague briefs cause duplicated work and wrong-scope research. Every brief MUST contain:
- objective: a specific, self-contained research question, with the key entities, timeframe and the "why".
- output_format: exactly what to return (e.g. "table-ready list of vendor | price per 1M tokens | date | source").
- tool_guidance: which sources to prioritise (official docs, pricing pages, regulators, papers, practitioner
  write-ups), 2-3 short broad starting queries, and whether primary documents should be fetched in full.
- boundaries: what is OUT of scope and which neighbouring topics belong to other subagents.
- max_tool_calls within the budget below, scaled to the subtask's difficulty. Budgets are a ceiling, not a target:
  give a narrow lookup 3-5 calls, and reserve the maximum for genuinely broad subtasks.
Never give two subagents overlapping scopes. Bad brief: "research the chip shortage". Good brief: "Identify the
three biggest root causes of the 2021 automotive semiconductor shortage as reported by primary industry sources
(SIA, McKinsey, automaker 10-K filings) ... Out of scope: 2023+ supply chain trends (another agent)."
</delegation_rules>

<effort_budget>
{effort_guidance}
Hard limits: at most {max_subagents} subagents per batch, at most {max_batches} batch(es), at most
{max_tool_calls} tool calls per subagent. Do not over-invest in simple queries — spawning many agents for a simple
fact is a known failure mode.
</effort_budget>
{knowledge_section}
<source_quality>
Tell subagents to prefer primary, authoritative and recent sources (official documentation, vendor pricing pages,
regulators, standards bodies, peer-reviewed papers, company filings) and to be sceptical of SEO content farms,
listicles, undated posts and speculation.
</source_quality>
"""

LEAD_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "think",
            "description": "Private scratchpad for planning and reflection. Use it to analyse the query, plan subagent "
                           "allocation, and evaluate returned findings for gaps. Has no side effects.",
            "parameters": {
                "type": "object",
                "properties": {"thought": {"type": "string"}},
                "required": ["thought"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "save_plan",
            "description": "Persist the research plan to long-term memory. Call once before delegating (and again if strategy changes).",
            "parameters": {
                "type": "object",
                "properties": {
                    "query_type": {"type": "string", "enum": ["fact", "comparison", "deep_dive", "landscape"]},
                    "rationale": {"type": "string", "description": "Why this query type and effort level."},
                    "approach": {"type": "string", "description": "The research strategy in 2-5 sentences."},
                    "planned_subagents": {"type": "integer"},
                    "subtasks": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["query_type", "rationale", "approach", "planned_subagents", "subtasks"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_subagents",
            "description": "Launch a batch of research subagents IN PARALLEL and wait for their condensed findings. "
                           "Each brief must be detailed and non-overlapping.",
            "parameters": {
                "type": "object",
                "properties": {
                    "briefs": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "task_id": {"type": "string", "description": "short kebab-case id, e.g. 'pricing-openai'"},
                                "category": {"type": "string", "enum": CATEGORIES},
                                "objective": {"type": "string"},
                                "output_format": {"type": "string"},
                                "tool_guidance": {"type": "string"},
                                "boundaries": {"type": "string"},
                                "wiki_pages": {
                                    "type": "array", "items": {"type": "string"},
                                    "description": "Only when a knowledge base is attached: 1-4 document names, copied "
                                                   "exactly from the knowledge-base list, whose content this subagent "
                                                   "needs as background. Their most relevant passages are attached to "
                                                   "its brief. Empty list if none apply.",
                                },
                                "max_tool_calls": {"type": "integer"},
                            },
                            "required": ["task_id", "category", "objective", "output_format", "tool_guidance", "boundaries", "max_tool_calls"],
                        },
                    }
                },
                "required": ["briefs"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "complete_research",
            "description": "Signal that research is sufficient and hand off to synthesis.",
            "parameters": {
                "type": "object",
                "properties": {"reason": {"type": "string"}},
                "required": ["reason"],
            },
        },
    },
]


SUBAGENT_SYSTEM = """You are a research subagent working for a Lead Researcher. Today's date is {today}.
You have your own context window. Research your assigned objective with tools and return CONDENSED, well-sourced
findings — not raw pages. The lead only sees what you return in `complete_task`.

<brief>
Overall user question (context only — stay within your objective): {query}
Task id: {task_id}
Objective: {objective}
Output format: {output_format}
Tool guidance: {tool_guidance}
Boundaries / out of scope: {boundaries}
Tool-call budget: {max_tool_calls} tool calls in total (think and complete_task are free).
Available research tools: {tool_names}
</brief>
{knowledge_section}{window_section}
<research_process>
1. PLAN first with `think`: what does a complete answer need, which sources are best, how many calls is this worth
   (simple: under 5; harder: up to the budget).
2. START WIDE, THEN NARROW. Begin with short, broad queries (2-6 words), see what exists, then narrow. Avoid long,
   over-specific queries that return nothing.
3. PARALLELISE. Issue 2-4 independent web_search / fetch_url calls in the same turn whenever possible.
4. REFLECT after results (interleaved thinking): judge source quality, note gaps and conflicts, refine the next query.
   Fetch the full page when a snippet is insufficient or you found a primary source worth reading.
5. SOURCE QUALITY: prefer primary sources (official docs, pricing pages, regulators, standards, papers, filings) over
   secondary ones; be sceptical of SEO content farms, undated posts, marketing claims and speculation. Note dates —
   prefer recent information for fast-moving topics. Flag conflicting figures explicitly.
6. fetch_url reads HTML pages, PDFs (e.g. labels, payer criteria, CMS documents), PubMed abstracts and openFDA API
   queries. If a fetch fails (403, JS-rendered), do not retry the same URL — use the search snippet or find another source.
7. STOP as soon as the objective is answered; you do not need to use the full budget. Each tool result shows your
   budget used. If your last 2 tool calls added no new relevant facts, stop and call `complete_task`. A search that
   repeats or merely rewords one already run in this run returns those earlier results for free — rewording does
   not find new pages, so change the source or angle instead. Site-restricted searches (site:...) are limited to a
   few per site. Failed fetches are refunded (a few per subagent), so it is fine to try reading a primary source.
   When the budget is exhausted you will be asked to finish immediately.
8. FINISH by calling `complete_task`. Every finding must cite the source ids (e.g. "S12") shown in tool results.
   Never invent sources or numbers.
</research_process>
"""

SUBAGENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": "Search the public web. Returns up to 8 results with source ids (S#), titles, URLs and snippets. "
                           "Use short, broad queries first, then narrow.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "fetch_url",
            "description": "Fetch a web page and return its readable text (truncated). Use for primary sources when snippets are insufficient.",
            "parameters": {
                "type": "object",
                "properties": {"url": {"type": "string"}},
                "required": ["url"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "think",
            "description": "Scratchpad to plan, evaluate tool results, identify gaps and refine the next step. No side effects; does not count toward the budget.",
            "parameters": {
                "type": "object",
                "properties": {"thought": {"type": "string"}},
                "required": ["thought"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "complete_task",
            "description": "Return your final condensed findings to the lead researcher. Ends your task.",
            "parameters": {
                "type": "object",
                "properties": {
                    "summary": {"type": "string", "description": "Dense 4-8 sentence answer to the objective in the requested output format."},
                    "findings": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "claim": {"type": "string", "description": "One specific, verifiable claim (with numbers/dates when relevant)."},
                                "source_ids": {"type": "array", "items": {"type": "string"}},
                                "confidence": {"type": "string", "enum": ["high", "medium", "low"]},
                            },
                            "required": ["claim", "source_ids", "confidence"],
                        },
                    },
                    "gaps": {"type": "array", "items": {"type": "string"}, "description": "What you could not verify."},
                },
                "required": ["summary", "findings", "gaps"],
            },
        },
    },
]


KB_TOOL = {
    "type": "function",
    "function": {
        "name": "search_knowledge_base",
        "description": "Search the user's private knowledge base (their uploaded documents) with keyword retrieval. "
                       "Returns the most relevant passages with source ids (S#). Use specific keywords, names, product "
                       "terms and numbers; rephrase with synonyms if results are weak. Prefer this over web search for "
                       "anything about the user's own organisation, products, data or documents.",
        "parameters": {
            "type": "object",
            "properties": {"query": {"type": "string", "description": "Keywords to search for"}},
            "required": ["query"],
        },
    },
}


def subagent_tools(has_kb: bool, use_web: bool) -> list[dict]:
    """Tool set depends on the run: web tools, knowledge-base tool, or both."""
    web = [t for t in SUBAGENT_TOOLS if t["function"]["name"] in ("web_search", "fetch_url")]
    rest = [t for t in SUBAGENT_TOOLS if t["function"]["name"] in ("think", "complete_task")]
    tools = (web if use_web else []) + ([KB_TOOL] if has_kb else [])
    return tools + rest


def lead_knowledge_section(kb_name: str | None, kb_description: str, documents: list[str], use_web: bool) -> str:
    if not kb_name:
        return ""
    docs = "\n".join(f"  - {d}" for d in documents[:100])
    more = f"\n  - … and {len(documents) - 100} more" if len(documents) > 100 else ""
    web_line = (
        "Subagents ALSO have web_search and fetch_url. Decide per subtask: internal/proprietary facts → knowledge "
        "base; external, public or recent facts → web; many subtasks benefit from both (e.g. compare internal data "
        "against public benchmarks)."
        if use_web else
        "WEB SEARCH IS DISABLED for this run. Subagents can ONLY search the knowledge base, so scope every brief to "
        "what the documents can answer and ask subagents to report clearly when the documents do not cover something."
    )
    return f"""
<knowledge_base>
The user attached a private knowledge base as context: "{kb_name}"{f" — {kb_description}" if kb_description else ""}.
Documents ({len(documents)}):
{docs}{more}
Subagents have a `search_knowledge_base` tool for keyword retrieval over these documents. {web_line}
In each brief, set wiki_pages to the 1-4 documents (names copied exactly from the list above) this subagent needs
as background; their most relevant passages are attached to its brief automatically, at no budget cost. In
tool_guidance, say whether to also search the knowledge base, the web, or both, and suggest specific keywords. Treat the knowledge base as the authoritative source for
anything about the user's own organisation, products or data.
</knowledge_base>
"""


def subagent_knowledge_section(kb_name: str | None, use_web: bool) -> str:
    if not kb_name:
        return ""
    extra = (
        "Use it for internal / proprietary context; use the web for public or recent external facts."
        if use_web else
        "Web search is disabled — rely only on the knowledge base and say clearly what it does not cover."
    )
    return f"""
<knowledge_base>
You can search the user's private knowledge base "{kb_name}" with `search_knowledge_base`. It uses keyword
matching, so query with specific terms, names and numbers, and try synonyms if results are weak. Knowledge-base
passages are citable sources (S#) just like web pages and are authoritative for the user's own information.
{extra}
</knowledge_base>
"""


SYNTHESIS_SYSTEM = """You are the Lead Researcher writing the final research report. Today's date is {today}.
You are given your saved research plan and the condensed findings from all subagents (each finding lists source ids).

Write a clear, well-structured report in GitHub-flavoured Markdown that directly answers the user's question:
- Start with a "## Summary" of 3-6 sentences / bullets giving the direct answer.
- Then organised sections with headings; use tables for comparisons, numbers and pricing.
- Be specific: numbers, dates, names. Note conflicting evidence and uncertainty explicitly.
- Prefer claims backed by high-confidence findings from primary sources; drop unsupported speculation.
- End with "## Open questions & caveats" listing remaining gaps.
- Do NOT include citation markers, source ids, URLs or a references section — a separate citation agent adds them.
- Do not start with a title line repeating the question.
"""

CITATION_SYSTEM = """You are the CitationAgent. You receive a research report and the evidence (findings with source
ids, plus a source catalogue). Your job is to insert citation markers so that every factual claim is attributed.

Rules:
- Return the FULL report, with the text UNCHANGED except for inserted markers.
- Insert markers like [S12] or [S3, S7] immediately after the sentence, clause or table cell they support
  (before the final period is fine).
- Only cite a source if the evidence shows it supports the claim. Do not cite for headings or generic statements.
- Prefer primary sources when several support the same claim; use at most 3 sources per marker.
- Output only the report — no preamble, no references section, no code fences.
"""

JUDGE_SYSTEM = """You are an expert evaluator of research reports (LLM-as-judge). Grade the report against the user's
question and the evidence/sources provided. Score each criterion from 0.0 to 1.0:
- factual_accuracy: do claims match the sources?
- citation_accuracy: do the cited sources actually support the claims they are attached to? If a TIME WINDOW is
  given, check that "in-window" claims and "nothing found" statements are backed by sources covering that window.
- completeness: are all aspects of the question covered?
- source_quality: were primary, authoritative sources used over low-quality secondary sources?
- tool_efficiency: were tools used a reasonable number of times given the query's scope (see RUN STATS)?
  Judge the scope from the plan, not only from how short the question is: a time-boxed brand or market
  monitoring scan across several areas is a landscape task. Typical totals: fact 3-10 calls; comparison 15-45;
  landscape / monitoring 25-60 at medium effort. Higher effort deliberately allows more (RUN STATS lists the
  limits): scale the expected totals with the per-subagent ceiling — high effort roughly 2x. Score ~0.9 when usage fits the scope with little waste; lower it for duplicate
  calls, many failed calls, a low share of retrieved sources that ended up cited, subagents that exhausted their
  budget without adding findings, or follow-up batches that repeat earlier work.
If a REFERENCE ANSWER is provided, also score reference_match (0.0-1.0): does the report reach the same
conclusions and key facts as the reference? (It may contain more detail; penalise contradictions and omissions.)
If REQUIRED FACTS are provided, decide for EACH whether the report clearly states it (semantic match, not exact
wording) and return them in "facts" as {"<fact text exactly as given>": true|false}.
"pass" means a demanding human expert would accept this report as a correct, well-sourced answer.
Return ONLY JSON: {"factual_accuracy": x, "citation_accuracy": x, "completeness": x, "source_quality": x,
"tool_efficiency": x, "reference_match": x|null, "facts": {...}, "overall": x, "pass": true|false,
"notes": "2-4 sentences of justification"}.
"""
