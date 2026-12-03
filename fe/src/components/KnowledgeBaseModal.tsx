import { useEffect, useRef, useState } from "react";
import { kbApi } from "../lib/api";
import type { KBHit, KnowledgeBase } from "../lib/types";
import { relTime } from "../lib/format";
import { Icon } from "./Icons";

const ACCEPT = ".txt,.md,.markdown,.csv,.tsv,.json,.yaml,.yml,.xml,.html,.htm,.pdf,.docx,.rst,.log";

interface Props {
  open: boolean;
  kbs: KnowledgeBase[];
  activeId: string | null;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
  onUse: (id: string) => void;
  toast: (msg: string, kind?: "ok" | "err") => void;
}

function fmtChars(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export function KnowledgeBaseModal({ open, kbs, activeId, onClose, onChanged, onUse, toast }: Props) {
  const [selected, setSelected] = useState<string | null>(activeId ?? kbs[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<KBHit[] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelected((cur) => (cur && kbs.some((k) => k.id === cur) ? cur : activeId ?? kbs[0]?.id ?? null));
    if (kbs.length === 0) setCreating(true);
  }, [open, kbs, activeId]);

  useEffect(() => {
    setHits(null);
    setQuery("");
  }, [selected]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const kb = kbs.find((k) => k.id === selected) ?? null;

  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    wrap(async () => {
      const k = await kbApi.create(name.trim(), desc.trim());
      setName("");
      setDesc("");
      setCreating(false);
      await onChanged();
      setSelected(k.id);
      toast(`Knowledge base “${k.name}” created`);
    });

  const upload = (files: File[]) =>
    kb &&
    files.length > 0 &&
    wrap(async () => {
      const r = await kbApi.upload(kb.id, files);
      await onChanged();
      if (r.added.length) toast(`Added ${r.added.length} document${r.added.length === 1 ? "" : "s"}`);
      r.errors.forEach((e) => toast(`${e.file}: ${e.error}`, "err"));
    });

  const addPaste = () =>
    kb &&
    wrap(async () => {
      await kbApi.addText(kb.id, pasteTitle.trim() || "Pasted text", pasteText);
      setPasteTitle("");
      setPasteText("");
      setPasteOpen(false);
      await onChanged();
      toast("Text added");
    });

  const removeDoc = (docId: string, docName: string) =>
    kb &&
    window.confirm(`Remove “${docName}” from this knowledge base?`) &&
    wrap(async () => {
      await kbApi.removeDoc(kb.id, docId);
      await onChanged();
    });

  const removeKb = () =>
    kb &&
    window.confirm(`Delete knowledge base “${kb.name}” and all its documents?`) &&
    wrap(async () => {
      await kbApi.remove(kb.id);
      setSelected(null);
      await onChanged();
      toast("Knowledge base deleted");
    });

  const runSearch = () =>
    kb &&
    query.trim() &&
    wrap(async () => {
      setHits((await kbApi.search(kb.id, query.trim())).hits);
    });

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Knowledge bases">
        <header className="modal-head">
          <div>
            <h2>
              <Icon name="book" size={18} /> Knowledge bases
            </h2>
            <p className="muted small">
              Optional private context. Subagents search it with a dedicated tool, and passages are cited like any other source.
            </p>
          </div>
          <button className="btn ghost sm icon-only" onClick={onClose} title="Close (Esc)">
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="modal-body">
          <aside className="kb-list">
            <button className={`kb-new ${creating ? "active" : ""}`} onClick={() => setCreating(true)}>
              <Icon name="plus" size={14} /> New knowledge base
            </button>
            {kbs.map((k) => (
              <button
                key={k.id}
                className={`kb-item ${!creating && k.id === selected ? "active" : ""}`}
                onClick={() => {
                  setCreating(false);
                  setSelected(k.id);
                }}
              >
                <span className="kb-item-name">
                  {k.name}
                  {k.id === activeId && <span className="pill pill-green">in use</span>}
                </span>
                <span className="kb-item-meta">
                  {k.document_count} docs · {fmtChars(k.char_count)} chars
                </span>
              </button>
            ))}
            {kbs.length === 0 && !creating && <div className="muted small pad-sm">No knowledge bases yet.</div>}
          </aside>

          <section className="kb-detail">
            {creating ? (
              <div className="kb-form">
                <h3>Create a knowledge base</h3>
                <label>
                  <span>Name</span>
                  <input autoFocus value={name} maxLength={120} placeholder="e.g. Acme product docs" onChange={(e) => setName(e.target.value)} />
                </label>
                <label>
                  <span>Description (helps the lead agent decide when to use it)</span>
                  <textarea
                    value={desc}
                    maxLength={1000}
                    placeholder="e.g. Internal PRDs, pricing sheets and Q3 support metrics for the Acme Copilot product"
                    onChange={(e) => setDesc(e.target.value)}
                  />
                </label>
                <div className="kb-form-actions">
                  {kbs.length > 0 && (
                    <button className="btn ghost" onClick={() => setCreating(false)}>
                      Cancel
                    </button>
                  )}
                  <button className="btn primary" disabled={busy || !name.trim()} onClick={create}>
                    {busy ? <span className="spinner light" /> : <Icon name="plus" size={14} />} Create
                  </button>
                </div>
              </div>
            ) : kb ? (
              <>
                <div className="kb-detail-head">
                  <div>
                    <h3>{kb.name}</h3>
                    {kb.description && <p className="muted small">{kb.description}</p>}
                    <div className="kb-stats">
                      <span><b>{kb.document_count}</b> documents</span>
                      <span><b>{kb.chunk_count}</b> passages</span>
                      <span><b>{fmtChars(kb.char_count)}</b> characters</span>
                      <span>updated {relTime(kb.updated_at)}</span>
                    </div>
                  </div>
                  <div className="kb-head-actions">
                    <button className="btn primary sm" disabled={kb.document_count === 0} onClick={() => onUse(kb.id)} title={kb.document_count === 0 ? "Add documents first" : ""}>
                      <Icon name="check" size={14} /> {kb.id === activeId ? "In use" : "Use for research"}
                    </button>
                    <button className="btn ghost sm icon-only" onClick={removeKb} title="Delete knowledge base">
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>

                <div
                  className={`dropzone ${drag ? "drag" : ""} ${busy ? "busy" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    void upload(Array.from(e.dataTransfer.files));
                  }}
                  onClick={() => fileRef.current?.click()}
                  role="button"
                >
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept={ACCEPT}
                    hidden
                    onChange={(e) => {
                      void upload(Array.from(e.target.files ?? []));
                      e.target.value = "";
                    }}
                  />
                  {busy ? <span className="spinner lg" /> : <Icon name="download" size={22} style={{ transform: "rotate(180deg)" }} />}
                  <div>
                    <b>Drop files here</b> or click to browse
                  </div>
                  <div className="muted small">PDF, DOCX, Markdown, TXT, CSV, JSON, HTML · up to 15 MB each</div>
                </div>

                <div className="kb-paste">
                  <button className="link-btn" onClick={() => setPasteOpen((v) => !v)}>
                    <Icon name="chevron" size={13} style={{ transform: pasteOpen ? "rotate(180deg)" : undefined }} /> Paste text instead
                  </button>
                  {pasteOpen && (
                    <div className="kb-paste-form">
                      <input placeholder="Title (optional)" value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} />
                      <textarea placeholder="Paste notes, a policy, meeting summary, data table…" value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
                      <div className="kb-form-actions">
                        <span className="muted small">{pasteText.length.toLocaleString()} chars</span>
                        <button className="btn primary sm" disabled={busy || pasteText.trim().length < 20} onClick={addPaste}>
                          Add text
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="section-title">Documents</div>
                <div className="kb-docs">
                  {kb.documents.length === 0 && <div className="muted small pad-sm">No documents yet — add files or paste text above.</div>}
                  {kb.documents.map((d) => (
                    <div key={d.id} className="kb-doc">
                      <span className="kb-doc-kind">{d.kind}</span>
                      <div className="kb-doc-body">
                        <div className="kb-doc-name" title={d.name}>{d.name}</div>
                        <div className="muted small">
                          {fmtChars(d.chars)} chars · {d.chunks} passages · {relTime(d.created_at)}
                        </div>
                      </div>
                      <button className="btn ghost sm icon-only" onClick={() => removeDoc(d.id, d.name)} title="Remove document">
                        <Icon name="trash" size={13} />
                      </button>
                    </div>
                  ))}
                </div>

                {kb.document_count > 0 && (
                  <div className="kb-test">
                    <div className="section-title">Test retrieval</div>
                    <div className="kb-test-row">
                      <div className="search">
                        <Icon name="search" size={14} />
                        <input
                          placeholder="Try a query the agents might use…"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && void runSearch()}
                        />
                      </div>
                      <button className="btn sm" disabled={!query.trim() || busy} onClick={runSearch}>
                        Search
                      </button>
                    </div>
                    {hits && (
                      <div className="kb-hits">
                        {hits.length === 0 && <div className="muted small">No matching passages.</div>}
                        {hits.map((h) => (
                          <div key={`${h.doc_id}-${h.chunk_index}`} className="kb-hit">
                            <div className="kb-hit-head">
                              <b>{h.doc_name}</b>
                              <span className="muted small">
                                passage {h.chunk_index + 1}/{h.chunk_total} · score {h.score}
                              </span>
                            </div>
                            <p>{h.text.slice(0, 320)}{h.text.length > 320 ? "…" : ""}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="empty flat">Select or create a knowledge base.</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
