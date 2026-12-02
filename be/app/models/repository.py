"""File-backed persistence for runs, events and artifacts.

Layout:  data/runs/<run_id>/run.json        — current snapshot (checkpoint)
                            events.jsonl    — append-only trace
                            plan.json       — lead agent memory
                            artifacts/*.json — full subagent outputs (lightweight refs go to the lead)
                            report.md
"""
from __future__ import annotations

import json
import os
import shutil
import threading
from pathlib import Path
from typing import Any, Iterator, Optional

from .schemas import Event, Run


class RunRepository:
    def __init__(self, data_dir: Path):
        self.root = Path(data_dir) / "runs"
        self.root.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def _dir(self, run_id: str) -> Path:
        if "/" in run_id or ".." in run_id:
            raise ValueError("invalid run id")
        return self.root / run_id

    # ---- runs -------------------------------------------------------------
    def save_run(self, run: Run) -> None:
        d = self._dir(run.id)
        d.mkdir(parents=True, exist_ok=True)
        tmp = d / "run.json.tmp"
        with self._lock:
            tmp.write_text(run.model_dump_json(), encoding="utf-8")
            os.replace(tmp, d / "run.json")

    def get_run(self, run_id: str) -> Optional[Run]:
        try:
            p = self._dir(run_id) / "run.json"
        except ValueError:
            return None
        if not p.exists():
            return None
        return Run.model_validate_json(p.read_text(encoding="utf-8"))

    def list_runs(self) -> list[Run]:
        runs = []
        for d in self.root.iterdir():
            p = d / "run.json"
            if p.exists():
                try:
                    runs.append(Run.model_validate_json(p.read_text(encoding="utf-8")))
                except Exception:
                    continue
        runs.sort(key=lambda r: r.created_at, reverse=True)
        return runs

    def delete_run(self, run_id: str) -> bool:
        d = self._dir(run_id)
        if not d.exists():
            return False
        shutil.rmtree(d)
        return True

    # ---- events -----------------------------------------------------------
    def append_event(self, run_id: str, event: Event) -> None:
        d = self._dir(run_id)
        d.mkdir(parents=True, exist_ok=True)
        with self._lock, open(d / "events.jsonl", "a", encoding="utf-8") as f:
            f.write(event.model_dump_json() + "\n")

    def read_events(self, run_id: str, after: int = 0) -> Iterator[Event]:
        p = self._dir(run_id) / "events.jsonl"
        if not p.exists():
            return
        with open(p, encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                ev = Event.model_validate_json(line)
                if ev.seq > after:
                    yield ev

    # ---- memory / artifacts ----------------------------------------------
    def save_json(self, run_id: str, name: str, data: Any) -> str:
        p = self._dir(run_id) / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        return name

    def load_json(self, run_id: str, name: str) -> Any:
        p = self._dir(run_id) / name
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None

    def save_text(self, run_id: str, name: str, text: str) -> str:
        p = self._dir(run_id) / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
        return name
