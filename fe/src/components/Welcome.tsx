import { useEffect, useState } from "react";
import { getConfig, type AppConfig } from "../lib/api";
import type { Effort } from "../lib/types";
import { Icon } from "./Icons";

const EXAMPLES: { q: string; effort: Effort; tag: string; icon: string }[] = [
  { q: "Compare LangGraph, CrewAI and OpenAI Agents SDK for building production AI agents", effort: "auto", tag: "Comparison", icon: "layers" },
  { q: "How should a technical PM define success metrics for an LLM-powered customer support copilot?", effort: "auto", tag: "Deep dive", icon: "target" },
  { q: "What are prompt caching discounts and cache lifetimes across OpenAI, Anthropic and Google?", effort: "medium", tag: "Pricing", icon: "coins" },
  { q: "When do the EU AI Act obligations for general-purpose AI model providers apply?", effort: "low", tag: "Fact", icon: "book" },
];

const PIPELINE = [
  { icon: "target", title: "Plan", text: "The lead agent analyses the question, picks a strategy and saves its plan to memory." },
  { icon: "users", title: "Parallel research", text: "Subagents search the web in parallel, each with its own context, brief and tool budget." },
  { icon: "layers", title: "Synthesis", text: "The lead reviews condensed findings, fills gaps with another batch, then writes the report." },
  { icon: "quote", title: "Citations", text: "A CitationAgent attributes every claim to the exact source that supports it." },
];

export function Welcome({ onPick }: { onPick: (q: string, e: Effort) => void }) {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  useEffect(() => {
    getConfig().then(setCfg).catch(() => undefined);
  }, []);

  return (
    <div className="welcome">
      <div className="welcome-hero">
        <div className="hero-glow" aria-hidden />
        <span className="eyebrow">
          <Icon name="bolt" size={13} /> Orchestrator–worker architecture
        </span>
        <h1>
          Research anything with a <span className="grad-text">team of AI agents</span>
        </h1>
        <p>
          A lead agent plans and delegates, parallel subagents dig through the web, and a citation agent makes sure every
          claim is backed by a source.
        </p>
        {cfg && (
          <div className="chips center">
            <span className="chip chip-accent">
              <Icon name="sparkles" size={12} />
              <span className="chip-k">lead</span>
              <b>{cfg.lead_model}</b>
            </span>
            <span className="chip">
              <Icon name="users" size={12} />
              <span className="chip-k">workers</span>
              <b>{cfg.worker_model}</b>
            </span>
            <span className="chip">
              <Icon name="globe" size={12} />
              <span className="chip-k">search</span>
              <b>{cfg.search_provider}</b>
            </span>
          </div>
        )}
      </div>

      <h2 className="welcome-h">Try an example</h2>
      <div className="examples">
        {EXAMPLES.map((ex) => (
          <button key={ex.q} className="example" onClick={() => onPick(ex.q, ex.effort)}>
            <span className="example-icon">
              <Icon name={ex.icon} size={16} />
            </span>
            <span className="example-body">
              <span className="example-tag">
                {ex.tag} · {ex.effort}
              </span>
              <span className="example-q">{ex.q}</span>
            </span>
            <Icon name="arrow" size={16} className="example-arrow" />
          </button>
        ))}
      </div>

      <h2 className="welcome-h">How it works</h2>
      <div className="pipeline">
        {PIPELINE.map((p, i) => (
          <div key={p.title} className="pipe-step">
            <div className="pipe-num">{i + 1}</div>
            <div className="pipe-icon">
              <Icon name={p.icon} size={18} />
            </div>
            <div className="pipe-title">{p.title}</div>
            <div className="pipe-text">{p.text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
