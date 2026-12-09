import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, kbApi } from "./lib/api";
import type { Effort, KnowledgeBase, RunSummary } from "./lib/types";
import { useRun, useTick } from "./lib/useRun";
import { useTheme } from "./lib/theme";
import { Sidebar } from "./components/Sidebar";
import { RunHeader, StatCards, Stepper } from "./components/RunHeader";
import { Welcome } from "./components/Welcome";
import { KnowledgeBaseModal } from "./components/KnowledgeBaseModal";
import { Icon } from "./components/Icons";
import { Orchestration } from "./tabs/Orchestration";
import { LiveView } from "./tabs/LiveView";
import { Report } from "./tabs/Report";
import { Timeline } from "./tabs/Timeline";
import { Sources } from "./tabs/Sources";
import { Trace } from "./tabs/Trace";
import { EvalsPage, type EvalRoute } from "./evals/EvalsPage";

type Tab = "live" | "orchestration" | "report" | "timeline" | "sources" | "trace";
interface Toast {
  id: number;
  msg: string;
  kind: "ok" | "err";
}

const TABS: Tab[] = ["live", "orchestration", "report", "timeline", "sources", "trace"];

type Route = { kind: "run"; id: string | null; tab: Tab } | { kind: "evals"; ev: EvalRoute };

/** Hash routes: #/run/<id>[/<tab>] · #/evals · #/evals/suite/<id> · #/evals/run/<id> */
function parseHash(): Route {
  const h = window.location.hash;
  const e = h.match(/^#\/evals(?:\/(suite|run)\/([^/]+))?\/?$/);
  if (e) return { kind: "evals", ev: e[1] ? { view: e[1] as "suite" | "run", id: decodeURIComponent(e[2]) } : { view: "list" } };
  const m = h.match(/^#\/run\/([^/]+)(?:\/([a-z]+))?$/);
  if (!m) return { kind: "run", id: null, tab: "orchestration" };
  const tab = (TABS as string[]).includes(m[2] ?? "") ? (m[2] as Tab) : "orchestration";
  return { kind: "run", id: decodeURIComponent(m[1]), tab };
}

export default function App() {
  const { theme, toggle } = useTheme();
  const [route, setRoute] = useState(parseHash);
  const runId = route.kind === "run" ? route.id : null;
  const tab = route.kind === "run" ? route.tab : "orchestration";
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [draft, setDraft] = useState("");
  const [effort, setEffort] = useState<Effort>("auto");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [kbId, setKbId] = useState<string | null>(null);
  const [useWeb, setUseWeb] = useState(true);
  const [kbOpen, setKbOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { run, events, error, setRun } = useRun(runId);
  useTick(run?.status === "running");

  const setTab = useCallback(
    (t: Tab) => {
      if (runId) window.location.hash = `#/run/${encodeURIComponent(runId)}${t === "orchestration" ? "" : `/${t}`}`;
    },
    [runId],
  );

  const toast = useCallback((msg: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const loadKbs = useCallback(async () => {
    try {
      const list = await kbApi.list();
      setKbs(list);
      // Drop the selection if that KB was deleted or emptied.
      setKbId((cur) => (cur && list.some((k) => k.id === cur && k.document_count > 0) ? cur : null));
    } catch {
      /* backend may be older / unavailable */
    }
  }, []);

  useEffect(() => {
    void loadKbs();
  }, [loadKbs]);

  const loadRuns = useCallback(() => {
    api.listRuns().then(setRuns).catch(() => undefined);
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHash);
    loadRuns();
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadRuns]);

  // "/" focuses the composer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const anyRunning = runs.some((r) => r.status === "running" || r.status === "queued");
  useEffect(() => {
    if (!anyRunning) return;
    const h = window.setInterval(loadRuns, 4000);
    return () => clearInterval(h);
  }, [anyRunning, loadRuns]);

  useEffect(() => {
    if (run && run.status !== "running") loadRuns();
  }, [run?.status, loadRuns]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    try {
      const r = await api.createRun(draft.trim(), effort, kbId, kbId ? useWeb : true);
      setDraft("");
      window.location.hash = `#/run/${encodeURIComponent(r.id)}`;
      loadRuns();
      toast("Research started");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const pickExample = (q: string, e: Effort) => {
    setDraft(q);
    setEffort(e);
    inputRef.current?.focus();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link copied");
    } catch {
      toast("Clipboard not available", "err");
    }
  };

  const del = async () => {
    if (!run || !window.confirm("Delete this run and its report permanently?")) return;
    try {
      await api.deleteRun(run.id);
      toast("Run deleted");
      window.location.hash = "#/";
      loadRuns();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const cancel = async () => {
    if (!run) return;
    try {
      await api.cancelRun(run.id);
      toast("Cancelling run…");
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="layout">
      <Sidebar
        ref={inputRef}
        runs={runs}
        activeId={runId}
        draft={draft}
        setDraft={setDraft}
        effort={effort}
        setEffort={setEffort}
        onStart={start}
        onRefresh={loadRuns}
        onSelect={(id) => (window.location.hash = `#/run/${encodeURIComponent(id)}`)}
        section={route.kind}
        theme={theme}
        onToggleTheme={toggle}
        kbs={kbs}
        kbId={kbId}
        setKbId={setKbId}
        useWeb={useWeb}
        setUseWeb={setUseWeb}
        onManageKb={() => setKbOpen(true)}
      />
      <KnowledgeBaseModal
        open={kbOpen}
        kbs={kbs}
        activeId={kbId}
        onClose={() => setKbOpen(false)}
        onChanged={loadKbs}
        onUse={(id) => {
          setKbId(id);
          setKbOpen(false);
          toast("Knowledge base attached to the next research");
        }}
        toast={toast}
      />
      <main className="main">
        <div className="main-inner">
          {route.kind === "evals" && <EvalsPage route={route.ev} kbs={kbs} recentRuns={runs} toast={toast} />}
          {route.kind === "run" && !runId && <Welcome onPick={pickExample} />}
          {runId && error && !run && (
            <div className="empty tall">
              <Icon name="alert" size={22} />
              <span>Could not load run: {error}</span>
            </div>
          )}
          {runId && !run && !error && <LoadingRun />}
          {run && (
            <>
              {run.origin === "eval" && run.eval_run_id && (
                <a className="ev-backlink" href={`#/evals/run/${encodeURIComponent(run.eval_run_id)}`}>
                  <Icon name="gauge" size={13} /> Part of an eval run — back to results
                </a>
              )}
              <RunHeader run={run} onCancel={cancel} onDelete={del} onCopyLink={copyLink} />
              <Stepper run={run} />
              <StatCards run={run} />
              <nav className="tabs" role="tablist">
                <TabBtn id="live" icon="activity" cur={tab} set={setTab}>
                  Live view {run.status === "running" && <span className="pill pill-live">live</span>}
                </TabBtn>
                <TabBtn id="orchestration" icon="layers" cur={tab} set={setTab}>
                  Orchestration
                </TabBtn>
                <TabBtn id="report" icon="report" cur={tab} set={setTab}>
                  Report {run.report_ready && <span className="pill pill-green">ready</span>}
                </TabBtn>
                <TabBtn id="timeline" icon="activity" cur={tab} set={setTab}>
                  Timeline
                </TabBtn>
                <TabBtn id="sources" icon="book" cur={tab} set={setTab}>
                  Sources <span className="pill">{run.stats.sources}</span>
                </TabBtn>
                <TabBtn id="trace" icon="terminal" cur={tab} set={setTab}>
                  Trace <span className="pill">{events.length}</span>
                </TabBtn>
              </nav>
              <section className="tab-body" key={tab}>
                {tab === "live" && <LiveView run={run} events={events} />}
                {tab === "orchestration" && <Orchestration run={run} events={events} />}
                {tab === "report" && <Report run={run} onEvaluated={setRun} toast={toast} />}
                {tab === "timeline" && <Timeline run={run} events={events} />}
                {tab === "sources" && <Sources run={run} />}
                {tab === "trace" && <Trace events={events} />}
              </section>
            </>
          )}
        </div>
      </main>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <Icon name={t.kind === "ok" ? "check" : "alert"} size={15} />
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}

function TabBtn({ id, icon, cur, set, children }: { id: Tab; icon: string; cur: Tab; set: (t: Tab) => void; children: ReactNode }) {
  return (
    <button role="tab" aria-selected={cur === id} className={`tab ${cur === id ? "active" : ""}`} onClick={() => set(id)}>
      <Icon name={icon} size={15} />
      {children}
    </button>
  );
}

function LoadingRun() {
  return (
    <div className="loading-run">
      <div className="skeleton" style={{ width: 120, height: 22 }} />
      <div className="skeleton" style={{ width: "70%", height: 30 }} />
      <div className="skeleton" style={{ width: "50%", height: 18 }} />
      <div className="stats">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 104, borderRadius: 14 }} />
        ))}
      </div>
    </div>
  );
}
