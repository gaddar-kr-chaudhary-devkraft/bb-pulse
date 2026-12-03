"""File-backed persistence for eval suites and eval runs.

Layout:  data/evals/suites/<suite_id>.json
         data/evals/runs/<eval_run_id>.json
"""
from __future__ import annotations

import os
import re
import threading
from pathlib import Path
from typing import Optional

from .eval_schemas import EvalRun, EvalSuite

_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,100}$")


class EvalRepository:
    def __init__(self, data_dir: Path):
        self.suites_dir = Path(data_dir) / "evals" / "suites"
        self.runs_dir = Path(data_dir) / "evals" / "runs"
        self.suites_dir.mkdir(parents=True, exist_ok=True)
        self.runs_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def _write(self, path: Path, data: str) -> None:
        tmp = path.with_suffix(".tmp")
        with self._lock:
            tmp.write_text(data, encoding="utf-8")
            os.replace(tmp, path)

    def _path(self, base: Path, id_: str) -> Optional[Path]:
        return base / f"{id_}.json" if _ID_RE.match(id_) else None

    # ---- suites -----------------------------------------------------------
    def save_suite(self, suite: EvalSuite) -> None:
        self._write(self.suites_dir / f"{suite.id}.json", suite.model_dump_json(indent=2))

    def get_suite(self, suite_id: str) -> Optional[EvalSuite]:
        p = self._path(self.suites_dir, suite_id)
        return EvalSuite.model_validate_json(p.read_text(encoding="utf-8")) if p and p.exists() else None

    def list_suites(self) -> list[EvalSuite]:
        out = []
        for p in self.suites_dir.glob("*.json"):
            try:
                out.append(EvalSuite.model_validate_json(p.read_text(encoding="utf-8")))
            except Exception:
                continue
        return sorted(out, key=lambda s: s.updated_at, reverse=True)

    def delete_suite(self, suite_id: str) -> bool:
        p = self._path(self.suites_dir, suite_id)
        if p and p.exists():
            p.unlink()
            return True
        return False

    # ---- runs -------------------------------------------------------------
    def save_run(self, run: EvalRun) -> None:
        self._write(self.runs_dir / f"{run.id}.json", run.model_dump_json())

    def get_run(self, run_id: str) -> Optional[EvalRun]:
        p = self._path(self.runs_dir, run_id)
        return EvalRun.model_validate_json(p.read_text(encoding="utf-8")) if p and p.exists() else None

    def list_runs(self, suite_id: Optional[str] = None) -> list[EvalRun]:
        out = []
        for p in self.runs_dir.glob("*.json"):
            try:
                r = EvalRun.model_validate_json(p.read_text(encoding="utf-8"))
            except Exception:
                continue
            if suite_id is None or r.suite_id == suite_id:
                out.append(r)
        return sorted(out, key=lambda r: r.created_at, reverse=True)

    def delete_run(self, run_id: str) -> bool:
        p = self._path(self.runs_dir, run_id)
        if p and p.exists():
            p.unlink()
            return True
        return False
