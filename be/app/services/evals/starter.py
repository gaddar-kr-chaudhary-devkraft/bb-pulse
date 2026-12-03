"""A small starter suite in the spirit of the article: a handful of realistic queries spanning query types.

Required facts are time-sensitive (pricing, regulation dates) — review and update them for your own use.
"""
from app.models.schemas import Effort

STARTER_NAME = "Starter suite"
STARTER_DESCRIPTION = (
    "Five realistic research questions across fact-finding, comparison and deep-dive types. "
    "The article suggests starting with ~20 queries drawn from real usage — add your own cases over time."
)

STARTER_CASES = [
    dict(
        query="What is the context window and API pricing of OpenAI's gpt-5.2 model?",
        effort=Effort.low, tags=["fact", "pricing"],
        must_include=[
            "gpt-5.2 has a 400,000-token context window",
            "Input pricing is $1.75 per 1M tokens",
            "Output pricing is $14 per 1M tokens",
        ],
    ),
    dict(
        query="When do the EU AI Act obligations for general-purpose AI model providers start to apply?",
        effort=Effort.low, tags=["fact", "regulation"],
        must_include=["GPAI provider obligations apply from 2 August 2025"],
    ),
    dict(
        query="What are the prompt caching discounts and cache lifetimes for OpenAI and Anthropic APIs?",
        effort=Effort.medium, tags=["comparison", "pricing"],
        must_include=[
            "Anthropic cache reads cost a fraction (about 10%) of the base input price",
            "Anthropic's default cache lifetime is 5 minutes",
            "OpenAI applies prompt caching automatically to long prompts with a discount on cached input tokens",
        ],
    ),
    dict(
        query="Compare LangGraph, CrewAI and OpenAI Agents SDK for building production AI agents",
        effort=Effort.auto, tags=["comparison", "frameworks"],
        must_include=[
            "LangGraph provides graph-based orchestration with checkpointing / durable state",
            "CrewAI is organised around crews of role-based agents and flows",
            "OpenAI Agents SDK provides handoffs and guardrails",
        ],
    ),
    dict(
        query="How should a technical PM define success metrics for an LLM-powered customer support copilot?",
        effort=Effort.auto, tags=["deep_dive", "product"],
        reference_answer=(
            "A good answer layers metrics: (1) business outcomes such as resolution/deflection rate, cost per "
            "ticket and retention; (2) operational efficiency such as average handle time and time to first "
            "response; (3) quality and customer experience such as CSAT, answer accuracy, groundedness and "
            "hallucination rate; (4) adoption by agents (usage, acceptance/edit rate of suggestions); and (5) "
            "safety, risk and governance guardrails. It recommends offline evaluation on a versioned golden set "
            "plus online measurement (A/B tests or holdouts), with baselines and guardrail thresholds."
        ),
        must_include=[
            "Resolution or deflection rate as an outcome metric",
            "Quality metrics such as accuracy, groundedness or hallucination rate",
            "Agent adoption or suggestion acceptance metrics",
            "Offline evaluation plus online A/B testing",
        ],
    ),
]
