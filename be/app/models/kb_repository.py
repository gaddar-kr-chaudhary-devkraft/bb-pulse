"""File-backed persistence for knowledge bases.

Layout:  data/kb/<kb_id>/kb.json            — metadata + document list
                         docs/<doc_id>.json — full text + chunks
"""
from __future__ import annotations

import os
import re
import shutil
import threading
from pathlib import Path
from typing import Optional

from .kb_schemas import KBDocumentContent, KnowledgeBase

_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")


class KBRepository:
    def __init__(self, data_dir: Path):
        self.root = Path(data_dir) / "kb"
        self.root.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def _dir(self, kb_id: str) -> Path:
        if not _ID_RE.match(kb_id):
            raise ValueError("invalid id")
        return self.root / kb_id

    def save(self, kb: KnowledgeBase) -> None:
        d = self._dir(kb.id)
        (d / "docs").mkdir(parents=True, exist_ok=True)
        tmp = d / "kb.json.tmp"
        with self._lock:
            tmp.write_text(kb.model_dump_json(indent=2), encoding="utf-8")
            os.replace(tmp, d / "kb.json")

    def get(self, kb_id: str) -> Optional[KnowledgeBase]:
        try:
            p = self._dir(kb_id) / "kb.json"
        except ValueError:
            return None
        return KnowledgeBase.model_validate_json(p.read_text(encoding="utf-8")) if p.exists() else None

    def list(self) -> list[KnowledgeBase]:
        out = []
        for d in self.root.iterdir():
            p = d / "kb.json"
            if p.exists():
                try:
                    out.append(KnowledgeBase.model_validate_json(p.read_text(encoding="utf-8")))
                except Exception:
                    continue
        out.sort(key=lambda k: k.updated_at, reverse=True)
        return out

    def delete(self, kb_id: str) -> bool:
        d = self._dir(kb_id)
        if not d.exists():
            return False
        shutil.rmtree(d)
        return True

    def save_doc(self, kb_id: str, doc: KBDocumentContent) -> None:
        p = self._dir(kb_id) / "docs" / f"{doc.id}.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(doc.model_dump_json(), encoding="utf-8")

    def get_doc(self, kb_id: str, doc_id: str) -> Optional[KBDocumentContent]:
        if not _ID_RE.match(doc_id):
            return None
        p = self._dir(kb_id) / "docs" / f"{doc_id}.json"
        return KBDocumentContent.model_validate_json(p.read_text(encoding="utf-8")) if p.exists() else None

    def delete_doc(self, kb_id: str, doc_id: str) -> None:
        if not _ID_RE.match(doc_id):
            return
        p = self._dir(kb_id) / "docs" / f"{doc_id}.json"
        if p.exists():
            p.unlink()
