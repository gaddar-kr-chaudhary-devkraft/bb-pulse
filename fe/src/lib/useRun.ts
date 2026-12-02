import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { RunDetail, TraceEvent } from "./types";

/** Loads a run snapshot, streams its trace over SSE, and refreshes the snapshot as events arrive. */
export function useRun(runId: string | null) {
  const [run, setRun] = useState<RunDetail | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const refreshTimer = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!runId) return;
    try {
      setRun(await api.getRun(runId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [runId]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current != null) return;
    refreshTimer.current = window.setTimeout(() => {
      refreshTimer.current = null;
      void refresh();
    }, 700);
  }, [refresh]);

  useEffect(() => {
    setRun(null);
    setEvents([]);
    setError(null);
    if (!runId) return;
    void refresh();

    let lastSeq = 0;
    let closed = false;
    let es: EventSource | null = null;
    const buffer: TraceEvent[] = [];
    let flushHandle: number | null = null;

    const flush = () => {
      flushHandle = null;
      if (!buffer.length) return;
      const batch = buffer.splice(0);
      setEvents((prev) => prev.concat(batch));
    };

    const open = () => {
      if (closed) return;
      es = new EventSource(api.streamUrl(runId, lastSeq));
      es.addEventListener("trace", (msg) => {
        const ev = JSON.parse((msg as MessageEvent).data) as TraceEvent;
        if (ev.seq <= lastSeq) return;
        lastSeq = ev.seq;
        buffer.push(ev);
        if (flushHandle == null) flushHandle = window.setTimeout(flush, 120);
        scheduleRefresh();
      });
      es.addEventListener("end", () => {
        es?.close();
        closed = true;
        flush();
        void refresh();
      });
      es.onerror = () => {
        es?.close();
        if (!closed) window.setTimeout(open, 2000); // reconnect, resuming after lastSeq
      };
    };
    open();

    return () => {
      closed = true;
      es?.close();
      if (flushHandle != null) clearTimeout(flushHandle);
      if (refreshTimer.current != null) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, [runId, refresh, scheduleRefresh]);

  return { run, events, error, refresh, setRun };
}

/** Re-render every second while `active`, for live elapsed counters. */
export function useTick(active: boolean) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const h = window.setInterval(() => setN((n) => n + 1), 1000);
    return () => clearInterval(h);
  }, [active]);
}
