import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { evalApi } from "../lib/api";
import type {
  Effort,
  EvalCase,
  EvalCaseInput,
  EvalCaseResult,
  EvalRunBrief,
  EvalSuite,
  KnowledgeBase,
  RunSummary,
} from "../lib/types";
import { fmtDuration, fmtTokens, relTime } from "../lib/format";
import { Icon } from "../components/Icons";
import { ScoreRing } from "../components/ScoreRing";
import { TrendChart } from "./TrendChart";

export type EvalRoute = { view: "list" } | { view: "suite"; id: string } | { view: "run"; id: string };
type Toast = (msg: string, kind?: "ok" | "err") => void;

interface Props {
  route: EvalRoute;
  kbs: KnowledgeBase[];
  recentRuns: RunSummary[];
  toast: Toast;
}

const CRITERIA = ["factual_accuracy", "citation_accuracy", "completeness", "source_quality", "tool_efficiency"];
const EFFORTS: Effort[] = ["auto", "low", "medium", "high"];
const ACTIVE = new Set(["queued", "running"]);

const go = (hash: string) => (window.location.hash = hash);
const suiteHash = (id: string) => `#/evals/suite/${encodeURIComponent(id)}`;
const runHash = (id: string) => `#/evals/run/${encodeURIComponent(id)}`;
const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v * 100)}%`);
const label = (k: string) => k.replace(/_/g, " ");

export function EvalsPage({ route, kbs, recentRuns, toast }: Props) {
  if (route.view === "suite") return <SuiteDetail key={route.id} id={route.id} kbs={kbs} recentRuns={recentRuns} toast={toast} />;
  if (route.view === "run") return <EvalRunDetail key={route.id} id={route.id} toast={toast} />;
  return <SuitesList toast={toast} />;
}

/* ------------------------------------------------------------------------ */
function usePoll<T>(load: () => Promise<T>, active: (v: T | null) => boolean, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void reload();
  }, [reload]);
  const isActive = active(data);
  useEffect(() => {
    if (!isActive) return;
    const h = window.setInterval(reload, 3000);
    return () => clearInterval(h);
  }, [isActive, reload]);
  return { data, error, reload, setData };
}

function PageHead({ crumbs, title, sub, actions }: { crumbs?: ReactNode; title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="ev-head">
      <div className="ev-head-text">
        {crumbs && <div className="ev-crumbs">{crumbs}</div>}
        <h1>{title}</h1>
        {sub && <div className="ev-sub">{sub}</div>}
      </div>
      {actions && <div className="ev-head-actions">{actions}</div>}
    </header>
  );
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className={`status-pill status-${status}`}>
      {ACTIVE.has(status) || status === "judging" ? <span className="spinner xs" /> : <span className={`dot dot-${status}`} />}
      {status}
    </span>
  );
}

function Delta({ cur, prev, unit = "pts", invert = false }: { cur: number | null | undefined; prev: number | null | undefined; unit?: string; invert?: boolean }) {
  if (cur == null || prev == null) return null;
  const d = unit === "pts" ? Math.round((cur - prev) * 100) : Math.round(((cur - prev) / (prev || 1)) * 100);
  if (d === 0) return <span className="delta flat">±0 {unit === "pts" ? "pts" : "%"}</span>;
  const good = invert ? d < 0 : d > 0;
  return (
    <span className={`delta ${good ? "up" : "down"}`} title="vs previous completed run">
      {d > 0 ? "▲" : "▼"} {d > 0 ? "+" : ""}
      {d} {unit === "pts" ? "pts" : "%"}
    </span>
  );
}

/* ---- Suites list --------------------------------------------------------- */
function SuitesList({ toast }: { toast: Toast }) {
  const { data: suites, error, reload } = usePoll(evalApi.suites, (v) => !!v?.some((s) => s.last_run && ACTIVE.has(s.last_run.status)), []);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const s = await evalApi.createSuite(name.trim(), desc.trim());
      toast("Suite created");
      go(suiteHash(s.id));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };
  const starter = async () => {
    setBusy(true);
    try {
      const s = await evalApi.createStarter();
      toast("Starter suite created");
      go(suiteHash(s.id));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ev-page">
      <PageHead
        title={
          <>
            <Icon name="gauge" size={22} /> Evals
          </>
        }
        sub="Run a fixed set of research questions through the full multi-agent pipeline, grade every report with the LLM judge (optionally against a reference answer and required facts), and track quality, cost and latency across changes."
        actions={
          <>
            <button className="btn" onClick={reload} title="Refresh">
              <Icon name="refresh" size={14} />
            </button>
            <button className="btn primary" onClick={() => setCreating((v) => !v)}>
              <Icon name="plus" size={14} /> New suite
            </button>
          </>
        }
      />

      {creating && (
        <div className="card ev-create">
          <div className="ev-form">
            <label>
              Name
              <input autoFocus value={name} maxLength={120} placeholder="e.g. Pricing & regulation facts" onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              <span className="ev-lbl">
                Description <span className="muted">optional</span>
              </span>
              <input value={desc} maxLength={1000} placeholder="What does this suite cover?" onChange={(e) => setDesc(e.target.value)} />
            </label>
          </div>
          <div className="ev-form-actions">
            <button className="btn ghost" onClick={() => setCreating(false)}>
              Cancel
            </button>
            <button className="btn primary" disabled={!name.trim() || busy} onClick={create}>
              Create suite
            </button>
          </div>
        </div>
      )}

      {error && !suites && (
        <div className="empty">
          <Icon name="alert" size={20} /> Could not load suites: {error}
        </div>
      )}
      {suites && suites.length === 0 && (
        <div className="empty tall ev-empty">
          <Icon name="target" size={26} />
          <b>No eval suites yet</b>
          <span>
            The article recommends starting small — around 20 queries representing real usage — because early prompt changes have large,
            visible effects.
          </span>
          <div className="ev-empty-actions">
            <button className="btn primary" onClick={starter} disabled={busy}>
              <Icon name="sparkles" size={14} /> Create starter suite (5 cases)
            </button>
            <button className="btn" onClick={() => setCreating(true)}>
              Start from scratch
            </button>
          </div>
        </div>
      )}
      {suites && suites.length > 0 && (
        <div className="ev-suites">
          {suites.map((s) => (
            <SuiteCard key={s.id} s={s} />
          ))}
          <button className="ev-suite-add" onClick={starter} disabled={busy}>
            <Icon name="sparkles" size={16} />
            Add starter suite
          </button>
        </div>
      )}
    </div>
  );
}

function SuiteCard({ s }: { s: EvalSuite }) {
  const lr = s.last_run;
  return (
    <a className="card ev-suite" href={suiteHash(s.id)}>
      <div className="ev-suite-top">
        <div className="ev-suite-name">{s.name}</div>
        {lr && <StatusPill status={lr.status} />}
      </div>
      <p className="ev-suite-desc">{s.description || "No description"}</p>
      <div className="ev-suite-metrics">
        <div>
          <span>Cases</span>
          <b>{s.case_count}</b>
        </div>
        <div>
          <span>Pass rate</span>
          <b>{pct(lr?.summary.pass_rate)}</b>
        </div>
        <div>
          <span>Avg score</span>
          <b>{pct(lr?.summary.avg_overall)}</b>
        </div>
      </div>
      <div className="ev-suite-foot">{lr ? `Last run ${relTime(lr.created_at)}` : "Never run"}</div>
    </a>
  );
}

/* ---- Suite detail ---------------------------------------------------------- */
function SuiteDetail({ id, kbs, recentRuns, toast }: { id: string; kbs: KnowledgeBase[]; recentRuns: RunSummary[]; toast: Toast }) {
  const { data: suite, error, setData: setSuite } = usePoll(() => evalApi.suite(id), () => false, [id]);
  const { data: runs, reload: reloadRuns } = usePoll(() => evalApi.runs(id), (v) => !!v?.some((r) => ACTIVE.has(r.status)), [id]);
  const [editing, setEditing] = useState<EvalCase | "new" | null>(null);
  const [runLabel, setRunLabel] = useState("");
  const [override, setOverride] = useState<Effort | "">("");
  const [concurrency, setConcurrency] = useState(2);
  const [starting, setStarting] = useState(false);

  if (error && !suite) return <div className="empty tall"><Icon name="alert" size={20} /> {error}</div>;
  if (!suite) return <div className="empty tall"><span className="spinner lg" /></div>;

  const run = async () => {
    setStarting(true);
    try {
      const er = await evalApi.start(suite.id, { label: runLabel, concurrency, effort_override: override || null });
      toast(`Eval started · ${er.results.length} cases`);
      go(runHash(er.id));
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setStarting(false);
    }
  };

  const rename = async () => {
    const n = window.prompt("Suite name", suite.name);
    if (n === null) return;
    const d = window.prompt("Description", suite.description);
    try {
      setSuite(await evalApi.updateSuite(suite.id, { name: n, description: d ?? suite.description }));
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete suite “${suite.name}”? Past eval runs stay in history.`)) return;
    await evalApi.deleteSuite(suite.id);
    toast("Suite deleted");
    go("#/evals");
  };

  const delCase = async (c: EvalCase) => {
    if (!window.confirm("Delete this case?")) return;
    try {
      setSuite(await evalApi.deleteCase(suite.id, c.id));
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  const running = runs?.find((r) => ACTIVE.has(r.status));
  const est = suite.cases.length;

  return (
    <div className="ev-page">
      <PageHead
        crumbs={<a href="#/evals">Evals</a>}
        title={suite.name}
        sub={suite.description || <span className="muted">No description</span>}
        actions={
          <>
            <button className="btn" onClick={rename}>
              Edit
            </button>
            <button className="btn danger icon-only" onClick={remove} title="Delete suite">
              <Icon name="trash" size={14} />
            </button>
          </>
        }
      />

      <div className="ev-grid">
        <section className="card ev-run-panel">
          <div className="card-title">
            <Icon name="bolt" size={15} /> Run this suite
          </div>
          <p className="muted small">
            Each case runs the real pipeline (lead {"→"} subagents {"→"} citations), then the judge grades the report. {est} case{est === 1 ? "" : "s"} will run{" "}
            {concurrency} at a time.
          </p>
          <label className="ev-field">
            <span className="ev-lbl">
              Label <span className="muted">optional</span>
            </span>
            <input value={runLabel} maxLength={120} placeholder="e.g. new lead prompt v2" onChange={(e) => setRunLabel(e.target.value)} />
          </label>
          <div className="ev-field">
            Effort
            <div className="seg">
              <button className={override === "" ? "active" : ""} onClick={() => setOverride("")}>
                Per case
              </button>
              {EFFORTS.map((e) => (
                <button key={e} className={override === e ? "active" : ""} onClick={() => setOverride(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="ev-field">
            Parallel cases
            <div className="seg">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} className={concurrency === n ? "active" : ""} onClick={() => setConcurrency(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          {running ? (
            <a className="btn primary block" href={runHash(running.id)}>
              <span className="spinner light" /> Eval in progress — view
            </a>
          ) : (
            <button className="btn primary block" disabled={starting || est === 0} onClick={run}>
              {starting ? <span className="spinner light" /> : <Icon name="bolt" size={14} />}
              {est === 0 ? "Add a case first" : `Run ${est} case${est === 1 ? "" : "s"}`}
            </button>
          )}
        </section>

        <section className="card ev-trend-card">
          <div className="card-title">
            <Icon name="activity" size={15} /> Score trend
          </div>
          {runs && <TrendChart runs={runs} onOpen={(rid) => go(runHash(rid))} />}
        </section>
      </div>

      <section className="ev-section">
        <div className="ev-section-head">
          <h2>
            Cases <span className="pill">{suite.cases.length}</span>
          </h2>
          <button className="btn sm primary" onClick={() => setEditing("new")}>
            <Icon name="plus" size={13} /> Add case
          </button>
        </div>
        {editing && (
          <CaseForm
            initial={editing === "new" ? null : editing}
            kbs={kbs}
            recentRuns={recentRuns}
            onCancel={() => setEditing(null)}
            onSave={async (c) => {
              try {
                setSuite(editing === "new" ? await evalApi.addCase(suite.id, c) : await evalApi.updateCase(suite.id, editing.id, c));
                setEditing(null);
                toast(editing === "new" ? "Case added" : "Case updated");
              } catch (e) {
                toast((e as Error).message, "err");
              }
            }}
          />
        )}
        {suite.cases.length === 0 && !editing && <div className="empty">No cases yet — add the questions you want to regression-test.</div>}
        <div className="ev-cases">
          {suite.cases.map((c, i) => (
            <div key={c.id} className="card ev-case">
              <div className="ev-case-n">{i + 1}</div>
              <div className="ev-case-body">
                <div className="ev-case-q">{c.query}</div>
                <div className="ev-case-meta">
                  <span className="pill pill-cap">{c.effort}</span>
                  {c.knowledge_base_id && (
                    <span className="pill">
                      <Icon name="book" size={10} /> {kbs.find((k) => k.id === c.knowledge_base_id)?.name ?? "KB"}
                      {!c.use_web && " only"}
                    </span>
                  )}
                  {c.must_include.length > 0 && <span className="pill pill-accent">{c.must_include.length} required facts</span>}
                  {c.reference_answer && <span className="pill pill-accent">reference answer</span>}
                  {c.tags.map((t) => (
                    <span key={t} className="tag">
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
              <div className="ev-case-actions">
                <button className="btn ghost sm icon-only" title="Edit" onClick={() => setEditing(c)}>
                  <Icon name="wrench" size={14} />
                </button>
                <button className="btn ghost sm icon-only" title="Delete" onClick={() => delCase(c)}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="ev-section">
        <div className="ev-section-head">
          <h2>
            History <span className="pill">{runs?.length ?? 0}</span>
          </h2>
          <button className="btn sm ghost" onClick={reloadRuns}>
            <Icon name="refresh" size={13} /> Refresh
          </button>
        </div>
        {runs && runs.length === 0 && <div className="empty">No eval runs yet.</div>}
        {runs && runs.length > 0 && <HistoryTable runs={runs} />}
      </section>
    </div>
  );
}

function HistoryTable({ runs }: { runs: EvalRunBrief[] }) {
  return (
    <div className="card ev-table-wrap">
      <table className="ev-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Run</th>
            <th>Status</th>
            <th className="num">Pass rate</th>
            <th className="num">Avg score</th>
            <th className="num">Fact recall</th>
            <th className="num">Avg tokens</th>
            <th className="num">Avg time</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r, i) => (
            <tr key={r.id} onClick={() => go(runHash(r.id))}>
              <td className="muted">{runs.length - i}</td>
              <td>
                <div className="ev-run-name">{r.label || "Untitled run"}</div>
                <div className="muted small">
                  {relTime(r.created_at)} · {r.lead_model}/{r.worker_model}
                  {r.effort_override ? ` · effort ${r.effort_override}` : ""}
                </div>
              </td>
              <td>
                <StatusPill status={r.status} />
              </td>
              <td className="num">{pct(r.summary.pass_rate)}</td>
              <td className="num">{pct(r.summary.avg_overall)}</td>
              <td className="num">{pct(r.summary.avg_fact_recall)}</td>
              <td className="num">{r.summary.avg_tokens != null ? fmtTokens(r.summary.avg_tokens) : "—"}</td>
              <td className="num">{fmtDuration(r.summary.avg_elapsed_s)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---- Case form ------------------------------------------------------------- */
function CaseForm({
  initial,
  kbs,
  recentRuns,
  onSave,
  onCancel,
}: {
  initial: EvalCase | null;
  kbs: KnowledgeBase[];
  recentRuns: RunSummary[];
  onSave: (c: EvalCaseInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState(initial?.query ?? "");
  const [effort, setEffort] = useState<Effort>(initial?.effort ?? "auto");
  const [kbId, setKbId] = useState<string>(initial?.knowledge_base_id ?? "");
  const [useWeb, setUseWeb] = useState(initial?.use_web ?? true);
  const [reference, setReference] = useState(initial?.reference_answer ?? "");
  const [facts, setFacts] = useState((initial?.must_include ?? []).join("\n"));
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    await onSave({
      query: query.trim(),
      effort,
      knowledge_base_id: kbId || null,
      use_web: kbId ? useWeb : true,
      reference_answer: reference.trim(),
      must_include: facts.split("\n").map((f) => f.trim()).filter(Boolean),
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
    });
    setBusy(false);
  };

  return (
    <div className="card ev-case-form">
      <div className="ev-case-form-head">
        <b>{initial ? "Edit case" : "New case"}</b>
        {!initial && recentRuns.length > 0 && (
          <select
            className="ev-select"
            value=""
            onChange={(e) => {
              const r = recentRuns.find((x) => x.id === e.target.value);
              if (r) {
                setQuery(r.query);
                setEffort(r.effort);
              }
            }}
          >
            <option value="">Import query from a past run…</option>
            {recentRuns.slice(0, 30).map((r) => (
              <option key={r.id} value={r.id}>
                {r.query.length > 90 ? `${r.query.slice(0, 90)}…` : r.query}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="ev-form">
        <label className="span-2">
          Research question
          <textarea autoFocus value={query} maxLength={2000} rows={2} onChange={(e) => setQuery(e.target.value)} placeholder="What should the system research?" />
        </label>
        <div className="ev-field">
          Effort
          <div className="seg">
            {EFFORTS.map((e) => (
              <button key={e} className={effort === e ? "active" : ""} onClick={() => setEffort(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <label>
          <span className="ev-lbl">
            Knowledge base <span className="muted">optional</span>
          </span>
          <span className="ev-inline">
            <select className="ev-select" value={kbId} onChange={(e) => setKbId(e.target.value)}>
              <option value="">None</option>
              {kbs.map((k) => (
                <option key={k.id} value={k.id} disabled={k.document_count === 0}>
                  {k.name} ({k.document_count} docs)
                </option>
              ))}
            </select>
            {kbId && (
              <label className="ev-check">
                <input type="checkbox" checked={useWeb} onChange={(e) => setUseWeb(e.target.checked)} /> also web
              </label>
            )}
          </span>
        </label>
        <label>
          <span className="ev-lbl">
            Required facts <span className="muted">one per line — judge checks each</span>
          </span>
          <textarea value={facts} rows={4} onChange={(e) => setFacts(e.target.value)} placeholder={"e.g. Input pricing is $1.75 per 1M tokens"} />
        </label>
        <label>
          <span className="ev-lbl">
            Reference answer <span className="muted">optional gold answer</span>
          </span>
          <textarea value={reference} rows={4} maxLength={10000} onChange={(e) => setReference(e.target.value)} placeholder="What a great answer should cover" />
        </label>
        <label className="span-2">
          <span className="ev-lbl">
            Tags <span className="muted">comma-separated</span>
          </span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="fact, pricing" />
        </label>
      </div>
      <div className="ev-form-actions">
        <button className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy || query.trim().length < 3} onClick={save}>
          {initial ? "Save case" : "Add case"}
        </button>
      </div>
    </div>
  );
}

/* ---- Eval run detail ------------------------------------------------------- */
function EvalRunDetail({ id, toast }: { id: string; toast: Toast }) {
  const { data: er, error, reload } = usePoll(() => evalApi.run(id), (v) => !v || ACTIVE.has(v.status), [id]);
  const [open, setOpen] = useState<string | null>(null);

  const ordered = useMemo(() => er?.results ?? [], [er]);
  if (error && !er) return <div className="empty tall"><Icon name="alert" size={20} /> {error}</div>;
  if (!er) return <div className="empty tall"><span className="spinner lg" /></div>;

  const s = er.summary;
  const p = er.previous?.summary;
  const finished = er.results.filter((r) => ["done", "error", "cancelled"].includes(r.status)).length;
  const active = ACTIVE.has(er.status);

  const cancel = async () => {
    await evalApi.cancel(er.id);
    toast("Cancelling eval…");
    void reload();
  };
  const remove = async () => {
    if (!window.confirm("Delete this eval run? The underlying research runs are kept.")) return;
    await evalApi.deleteRun(er.id);
    toast("Eval run deleted");
    go(suiteHash(er.suite_id));
  };

  return (
    <div className="ev-page">
      <PageHead
        crumbs={
          <>
            <a href="#/evals">Evals</a> <span>/</span> <a href={suiteHash(er.suite_id)}>{er.suite_name}</a>
          </>
        }
        title={er.label || "Eval run"}
        sub={
          <span className="ev-chips">
            <StatusPill status={er.status} />
            <span className="chip">
              <Icon name="sparkles" size={12} /> lead {er.lead_model}
            </span>
            <span className="chip">
              <Icon name="users" size={12} /> workers {er.worker_model}
            </span>
            <span className="chip">
              <Icon name="clock" size={12} /> {new Date(er.created_at * 1000).toLocaleString()}
            </span>
            {er.effort_override && <span className="chip">effort {er.effort_override}</span>}
          </span>
        }
        actions={
          <>
            {active && (
              <button className="btn danger" onClick={cancel}>
                <Icon name="stop" size={13} /> Cancel
              </button>
            )}
            <button className="btn danger icon-only" onClick={remove} title="Delete eval run">
              <Icon name="trash" size={14} />
            </button>
          </>
        }
      />

      {er.error && (
        <div className="ev-alert">
          <Icon name="alert" size={15} /> {er.error}
        </div>
      )}

      <div className="ev-progress">
        <div className="ev-progress-bar">
          <div style={{ width: `${(finished / Math.max(1, s.cases)) * 100}%` }} />
        </div>
        <span>
          {finished}/{s.cases} cases finished{s.errors ? ` · ${s.errors} error${s.errors > 1 ? "s" : ""}` : ""}
        </span>
      </div>

      <div className="ev-kpis">
        <div className="card ev-kpi ev-kpi-hero">
          <ScoreRing value={s.avg_overall ?? 0} size={92} label="avg score" />
          <div>
            <div className="ev-kpi-label">Average judge score</div>
            <div className="ev-kpi-value">{pct(s.avg_overall)}</div>
            <Delta cur={s.avg_overall} prev={p?.avg_overall} />
          </div>
        </div>
        <Kpi icon="check" label="Pass rate" value={pct(s.pass_rate)} sub={`${s.completed} graded`} delta={<Delta cur={s.pass_rate} prev={p?.pass_rate} />} />
        <Kpi icon="target" label="Fact recall" value={pct(s.avg_fact_recall)} sub="required facts found" delta={<Delta cur={s.avg_fact_recall} prev={p?.avg_fact_recall} />} />
        <Kpi icon="quote" label="Reference match" value={pct(s.avg_reference_match)} sub="vs gold answers" delta={<Delta cur={s.avg_reference_match} prev={p?.avg_reference_match} />} />
        <Kpi
          icon="coins"
          label="Avg tokens / case"
          value={s.avg_tokens != null ? fmtTokens(s.avg_tokens) : "—"}
          sub={`${fmtTokens(s.total_tokens)} total`}
          delta={<Delta cur={s.avg_tokens} prev={p?.avg_tokens} unit="%" invert />}
        />
        <Kpi
          icon="clock"
          label="Avg time / case"
          value={fmtDuration(s.avg_elapsed_s)}
          sub={s.avg_tool_calls != null ? `${s.avg_tool_calls.toFixed(1)} tool calls avg` : ""}
          delta={<Delta cur={s.avg_elapsed_s} prev={p?.avg_elapsed_s} unit="%" invert />}
        />
      </div>

      <section className="card ev-criteria">
        <div className="card-head">
          <div className="card-title">
            <Icon name="gauge" size={15} /> Rubric breakdown
          </div>
          {er.previous && (
            <span className="muted small ev-prev-key">
              <i /> previous run{er.previous.label ? ` (${er.previous.label})` : ""}
            </span>
          )}
        </div>
        <div className="ev-criteria-grid">
          {CRITERIA.map((k) => {
            const v = s.avg_scores[k];
            const pv = p?.avg_scores[k];
            return (
              <div key={k} className="ev-crit">
                <div className="ev-crit-head">
                  <span>{label(k)}</span>
                  <span>
                    <b>{v != null ? v.toFixed(2) : "—"}</b> <Delta cur={v} prev={pv} />
                  </span>
                </div>
                <div className="ev-crit-bar">
                  <div style={{ width: `${(v ?? 0) * 100}%` }} />
                  {pv != null && <i style={{ left: `${pv * 100}%` }} title={`previous ${pv.toFixed(2)}`} />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ev-section">
        <div className="ev-section-head">
          <h2>
            Cases <span className="pill">{er.results.length}</span>
          </h2>
        </div>
        <div className="ev-results">
          {ordered.map((r, i) => (
            <ResultRow key={r.case_id} r={r} n={i + 1} open={open === r.case_id} toggle={() => setOpen(open === r.case_id ? null : r.case_id)} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Kpi({ icon, label: l, value, sub, delta }: { icon: string; label: string; value: string; sub?: string; delta?: ReactNode }) {
  return (
    <div className="card ev-kpi">
      <div className="ev-kpi-label">
        <Icon name={icon} size={13} /> {l}
      </div>
      <div className="ev-kpi-value">{value}</div>
      <div className="ev-kpi-sub">
        {delta}
        <span>{sub}</span>
      </div>
    </div>
  );
}

function ResultRow({ r, n, open, toggle }: { r: EvalCaseResult; n: number; open: boolean; toggle: () => void }) {
  const factEntries = Object.entries(r.facts);
  const verdict =
    r.status !== "done" ? null : r.passed ? (
      <span className="judge-badge pass">
        <Icon name="check" size={11} /> Pass
      </span>
    ) : (
      <span className="judge-badge fail">
        <Icon name="x" size={11} /> Fail
      </span>
    );
  return (
    <div className={`card ev-result ${open ? "open" : ""}`}>
      <button className="ev-result-row" onClick={toggle} aria-expanded={open}>
        <span className="ev-case-n">{n}</span>
        <span className="ev-result-q">{r.query}</span>
        <span className="ev-result-stats">
          {r.status === "done" ? (
            <>
              <span className="ev-score">{pct(r.overall)}</span>
              {r.fact_recall != null && <span className="muted small">facts {pct(r.fact_recall)}</span>}
              <span className="muted small">{fmtTokens(r.tokens)}</span>
              <span className="muted small">{fmtDuration(r.elapsed_s)}</span>
              {verdict}
            </>
          ) : (
            <StatusPill status={r.status} />
          )}
        </span>
        <Icon name="chevron" size={14} className="ev-chev" />
      </button>
      {open && (
        <div className="ev-result-body">
          {r.error && (
            <div className="ev-alert">
              <Icon name="alert" size={14} /> {r.error}
            </div>
          )}
          {r.status === "done" && (
            <div className="ev-result-grid">
              <div>
                <div className="section-title">Rubric</div>
                <div className="judge-scores">
                  {CRITERIA.filter((k) => k in r.scores).map((k) => (
                    <div key={k} className="judge-score">
                      <div className="judge-score-head">
                        <span>{label(k)}</span>
                        <b>{r.scores[k].toFixed(2)}</b>
                      </div>
                      <div className="judge-bar">
                        <div style={{ width: `${r.scores[k] * 100}%` }} />
                      </div>
                    </div>
                  ))}
                  {r.reference_match != null && (
                    <div className="judge-score">
                      <div className="judge-score-head">
                        <span>reference match</span>
                        <b>{r.reference_match.toFixed(2)}</b>
                      </div>
                      <div className="judge-bar">
                        <div style={{ width: `${r.reference_match * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div>
                {factEntries.length > 0 && (
                  <>
                    <div className="section-title">
                      Required facts · {factEntries.filter(([, ok]) => ok).length}/{factEntries.length}
                    </div>
                    <ul className="facts">
                      {factEntries.map(([f, ok]) => (
                        <li key={f} className={ok ? "ok" : "miss"}>
                          <Icon name={ok ? "check" : "x"} size={13} />
                          <span>{f}</span>
                          <em>{ok ? "found" : "missing"}</em>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {r.notes && (
                  <>
                    <div className="section-title">Judge notes</div>
                    <p className="judge-notes">{r.notes}</p>
                  </>
                )}
                <div className="ev-result-meta">
                  <span>{r.subagents} subagents</span>
                  <span>{r.tool_calls} tool calls</span>
                  <span>{r.citations} citations</span>
                </div>
              </div>
            </div>
          )}
          {r.run_id && (
            <a className="btn sm" href={`#/run/${encodeURIComponent(r.run_id)}${r.status === "done" ? "/report" : ""}`}>
              <Icon name="arrow" size={13} /> Open research run
            </a>
          )}
        </div>
      )}
    </div>
  );
}
