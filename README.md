# Multi Agent Research System

An implementation of the orchestrator-worker architecture described in Anthropic's
[How we built our multi-agent research system](https://www.anthropic.com/research/multi-agent-research-system),
running on Azure OpenAI with **`gpt-5.5` as the lead agent** and **`gpt-5.2` as the subagents**.

```
be/   FastAPI backend (MVC)        → http://127.0.0.1:8765   (also serves fe/dist)
fe/   React + Vite + TS frontend   → http://127.0.0.1:5173   (dev, proxies /api)
```

## How a run works

| Phase | What happens | Article principle |
|---|---|---|
| **Plan** | Lead (`gpt-5.5`) thinks, classifies the query (`fact` / `comparison` / `deep_dive` / `landscape`), and calls `save_plan`, which writes `plan.json` to memory | Extended thinking; save plan because context gets truncated |
| **Research** | Lead calls `run_subagents` with detailed briefs (objective, output format, tool guidance, boundaries, tool budget). Subagents (`gpt-5.2`) run **in parallel** (up to 5 at once), each looping `web_search` / `fetch_url` / `think`, with **parallel tool calls** inside each turn | Teach the orchestrator to delegate; scale effort; start wide then narrow; interleaved thinking; parallel tool calling |
| **Iterate** | Lead reviews the condensed findings, and either runs another targeted batch or calls `complete_research` | Subagents act as filters; stop when sufficient |
| **Synthesis** | Lead writes the report from **memory** (plan + subagent artifacts on disk), not from its own possibly-long context | External memory / artifacts |
| **Citations** | A separate **CitationAgent** inserts `[S#]` markers, which are rendered as numbered links plus a Sources list | CitationAgent |
| **Evaluate** *(on demand)* | An LLM judge scores factual accuracy, citation accuracy, completeness, source quality and tool efficiency (0–1), plus pass/fail | LLM-as-judge rubric |

Effort scaling (embedded in the lead's prompt and enforced as hard limits):

| Effort | Subagents / batch | Batches | Tool calls / subagent |
|---|---|---|---|
| low | 1 | 1 | ≤ 8 |
| medium | ≤ 4 | ≤ 2 | ≤ 12 |
| high | ≤ 8 | ≤ 3 | ≤ 18 |
| auto | lead decides (fact 1 · comparison 2-4 · complex 4-6) | ≤ 2 | ≤ 15 |

Reliability: retries with backoff on LLM calls; tool errors go back to the agent so it can adapt, and are counted as
"errors recovered"; subagents are forced to call `complete_task` when their budget runs out; the run state is checkpointed to
`run.json`; every step is appended to `events.jsonl` (the trace) and streamed to the UI over SSE.

## Backend (`be/`) — MVC

```
app/
  models/       M — Pydantic domain models (Run, SubagentState, Source, Event…) + file repository
  views/        V — response presenters (RunDetailView, RunSummaryView, stats, SSE framing)
  controllers/  C — FastAPI routers (/api/runs …)
  services/     business logic
    research_service.py   pipeline: plan → research → synthesis → citations → report
    run_context.py        tracing, token accounting, source registry, checkpoints
    event_bus.py          live pub/sub for SSE
    agents/  lead_agent.py · subagent.py · citation_agent.py · judge.py · prompts.py
    tools/   search.py (Azure built-in web_search, ddgs fallback) · fetch.py
  core/         config.py (settings) · llm.py (Azure OpenAI v1 client, retries, usage tracking)
data/runs/<id>/  run.json · events.jsonl · plan.json · artifacts/*.json · report.md
```

API:

| Method | Path | |
|---|---|---|
| POST | `/api/runs` | `{query, effort}` starts a run |
| GET | `/api/runs` | recent runs |
| GET | `/api/runs/{id}` | snapshot (subagents, sources, stats) |
| GET | `/api/runs/{id}/stream?after=N` | SSE trace stream (replay + live) |
| GET | `/api/runs/{id}/events?after=N` | trace page |
| GET | `/api/runs/{id}/report` | cited markdown report |
| POST | `/api/runs/{id}/evaluate` | LLM-as-judge |
| POST | `/api/runs/{id}/cancel` · DELETE `/api/runs/{id}` | |

## Run it

```bash
# backend (reads AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_API_KEY from the repo-root .env)
python3 -m venv .venv && .venv/bin/pip install -r be/requirements.txt
cd be && ../.venv/bin/python run.py          # http://127.0.0.1:8765

# frontend, dev mode with hot reload
cd fe && npm install && npm run dev          # http://localhost:5173

# or build once, and the backend serves it at http://127.0.0.1:8765
cd fe && npm run build
```

Configure models and search in `.env` (see `be/.env.example`): `LEAD_MODEL`, `WORKER_MODEL`, `CITATION_MODEL`,
`SEARCH_MODEL`, `SEARCH_PROVIDER=azure|ddgs`.

## Knowledge base (optional context)

Attach your own documents to a run as private context. It's optional, and the default is web-only research.

- **Manage** knowledge bases from the composer ("Knowledge base → Manage"): create one, then drag in PDF, DOCX,
  Markdown, TXT, CSV, JSON or HTML files (up to 15 MB each), or paste text. "Test retrieval" previews what agents will find.
- **Attach** one to a run with the composer dropdown. "Also search the web" can be turned off for
  knowledge-base-only research.
- **How agents use it:** the lead agent's prompt lists the knowledge base's name, description and documents, and
  it's told to say in each brief whether to use the knowledge base, the web, or both. Subagents get a dedicated
  `search_knowledge_base` tool (BM25 keyword retrieval over ~1,200-character passages; no embeddings needed). Passages
  become citable sources, so the CitationAgent attributes claims to your documents. Citation links open the passage text.
- Storage: `be/data/kb/<kb_id>/` (kb.json plus docs/*.json), which is git-ignored.

| Method | Path | |
|---|---|---|
| GET / POST | `/api/kb` | list / create `{name, description}` |
| GET / DELETE | `/api/kb/{id}` | |
| POST | `/api/kb/{id}/documents` | multipart `files` upload |
| POST | `/api/kb/{id}/text` | `{title, text}` |
| DELETE | `/api/kb/{id}/documents/{doc_id}` | |
| POST | `/api/kb/{id}/search` | `{query, k}` retrieval preview |
| GET | `/api/kb/{id}/documents/{doc_id}/chunks/{n}` | passage text (citation target) |

`POST /api/runs` also accepts `knowledge_base_id` (optional) and `use_web` (default `true`).

## Evals

Following the article's advice — start small with ~20 realistic queries, grade **outcomes** (not the exact path)
with a single LLM-as-judge call, and track scores across changes — the **Evals** tab (sidebar → Evals) lets you
regression-test the whole system.

- **Suites & cases.** A suite is a list of cases: a research question, an effort level, an optional knowledge base,
  and optionally a **reference answer** and **required facts** (one per line). "Create starter suite" adds five
  example cases (facts are time-sensitive, so review them). Cases can be imported from past runs.
- **Eval runs.** Each case runs the real pipeline (lead → subagents → citations), 1–4 cases in parallel, with an
  optional effort override and label (e.g. "lead prompt v2"). The judge then scores the report on the five rubric
  criteria, plus `reference_match` against the gold answer and a found/missing check on each required fact.
  A case **passes** when the judge passes it and at least 75% of required facts are found.
- **Results.** Pass rate, average score, fact recall, reference match, tokens and time per case, with deltas against
  the previous completed run; a rubric breakdown with the previous run marked; a score trend chart across runs;
  and per-case details linking to the underlying research run. Eval runs are hidden from "Recent runs".
- Storage: `be/data/evals/suites/*.json` and `be/data/evals/runs/*.json` (git-ignored). Restarting the server marks
  in-flight eval runs as interrupted.

| Method | Path | |
|---|---|---|
| GET / POST | `/api/evals/suites` | list / create `{name, description}` |
| POST | `/api/evals/suites/starter` | create the starter suite |
| GET / PATCH / DELETE | `/api/evals/suites/{id}` | |
| POST | `/api/evals/suites/{id}/cases` | add case `{query, effort, knowledge_base_id, use_web, reference_answer, must_include[], tags[]}` |
| PUT / DELETE | `/api/evals/suites/{id}/cases/{case_id}` | |
| POST | `/api/evals/suites/{id}/run` | `{label, concurrency (1–4), effort_override, case_ids}` |
| GET | `/api/evals/runs?suite_id=` | eval run history |
| GET / DELETE | `/api/evals/runs/{id}` | results, summary, previous-run comparison |
| POST | `/api/evals/runs/{id}/cancel` | cancels the eval and its in-flight research runs |

`GET /api/runs` excludes eval-generated runs unless `?include_evals=true`.
