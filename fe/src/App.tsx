import { useCallback, useEffect, useState } from "react";
import { api } from "./lib/api";
import type { Effort, RunSummary } from "./lib/types";
import { useRun, useTick } from "./lib/useRun";
import { Sidebar } from "./components/Sidebar";
import { RunHeader, StatCards, Stepper } from "./components/RunHeader";
import { Orchestration } from "./tabs/Orchestration";
import { Report } from "./tabs/Report";
import { Timeline } from "./tabs/Timeline";
import { Sources } from "./tabs/Sources";
import { Trace } from "./tabs/Trace";

type Tab = "orchestration" | "report" | "timeline" | "sources" | "trace";

function parseHash(): string | null {
  const m = window.location.hash.match(/^#\/run\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : null;
}

export default function App() {
  const [runId, setRunId] = useState<string | null>(parseHash());
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [tab, setTab] = useState<Tab>("orchestration");
  const { run, events, error, setRun } = useRun(runId);
  useTick(run?.status === "running");

  const loadRuns = useCallback(() => {
    api.listRuns().then(setRuns).catch(() => undefined);
  }, []);

  useEffect(() => {
    const onHash = () => setRunId(parseHash());
    window.addEventListener("hashchange", onHash);
    loadRuns();
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadRuns]);

  // Keep sidebar fresh while something is running.
  const anyRunning = runs.some((r) => r.status === "running" || r.status === "queued");
  useEffect(() => {
    if (!anyRunning) return;
    const h = window.setInterval(loadRuns, 4000);
    return () => clearInterval(h);
  }, [anyRunning, loadRuns]);

  // Refresh list when the open run finishes.
  useEffect(() => {
    if (run && run.status !== "running") loadRuns();
  }, [run?.status, loadRuns]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (query: string, effort: Effort) => {
    const r = await api.createRun(query, effort);
    setTab("orchestration");
    window.location.hash = `#/run/${encodeURIComponent(r.id)}`;
    loadRuns();
  };

  return (
    <div className="layout">
      <Sidebar
        runs={runs}
        activeId={runId}
        onStart={start}
        onRefresh={loadRuns}
        onSelect={(id) => (window.location.hash = `#/run/${encodeURIComponent(id)}`)}
      />
      <main className="main">
        {!runId && <Welcome />}
        {runId && error && !run && <div className="empty-block">Could not load run: {error}</div>}
        {runId && !run && !error && <div className="empty-block">Loading…</div>}
        {run && (
          <>
            <RunHeader run={run} onCancel={() => api.cancelRun(run.id).catch(() => undefined)} />
            <Stepper run={run} />
            <StatCards run={run} />
            <nav className="tabs">
              <TabBtn id="orchestration" cur={tab} set={setTab}>
                Orchestration
              </TabBtn>
              <TabBtn id="report" cur={tab} set={setTab}>
                Report {run.report_ready && <span className="badge-ready">ready</span>}
              </TabBtn>
              <TabBtn id="timeline" cur={tab} set={setTab}>
                Timeline
              </TabBtn>
              <TabBtn id="sources" cur={tab} set={setTab}>
                Sources <span className="badge-count">{run.stats.sources}</span>
              </TabBtn>
              <TabBtn id="trace" cur={tab} set={setTab}>
                Trace
              </TabBtn>
            </nav>
            <section className="tab-body">
              {tab === "orchestration" && <Orchestration run={run} />}
              {tab === "report" && <Report run={run} onEvaluated={setRun} />}
              {tab === "timeline" && <Timeline run={run} events={events} />}
              {tab === "sources" && <Sources run={run} />}
              {tab === "trace" && <Trace events={events} />}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function TabBtn({ id, cur, set, children }: { id: Tab; cur: Tab; set: (t: Tab) => void; children: React.ReactNode }) {
  return (
    <button className={`tab ${cur === id ? "active" : ""}`} onClick={() => set(id)}>
      {children}
    </button>
  );
}

function Welcome() {
  return (
    <div className="welcome">
      <h1>Multi-agent research</h1>
      <p className="muted">
        A lead agent plans the research, saves its plan to memory, and spawns parallel subagents that search the web
        and return condensed findings. The lead iterates if there are gaps, synthesizes a report, and a CitationAgent
        attributes every claim to its sources.
      </p>
      <div className="welcome-grid">
        <div>
          <b>Low</b>
          <span>1 subagent · 3-8 tool calls — simple facts</span>
        </div>
        <div>
          <b>Medium</b>
          <span>2-4 subagents · 10-12 calls each — comparisons</span>
        </div>
        <div>
          <b>High</b>
          <span>up to 8 subagents · 3 batches — deep dives &amp; landscapes</span>
        </div>
        <div>
          <b>Auto</b>
          <span>the lead agent scales effort to query complexity</span>
        </div>
      </div>
    </div>
  );
}
