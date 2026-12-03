"""Knowledge-base business logic: create, ingest documents, search."""
from __future__ import annotations

import re
import time
import uuid
from typing import Optional

from app.core.config import get_settings
from app.models.kb_repository import KBRepository
from app.models.kb_schemas import KBDocument, KBDocumentContent, KBHit, KnowledgeBase

from .bm25 import BM25
from .parsing import ParseError, chunk_text, extract_text, normalize

MAX_FILE_BYTES = 15 * 1024 * 1024
MAX_DOC_CHARS = 2_000_000


def _slug(s: str, n: int = 32) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:n].strip("-") or "kb"


class KBService:
    def __init__(self, repo: KBRepository):
        self.repo = repo
        self._index: dict[str, tuple[float, BM25, list[tuple[str, str, int, int, str]]]] = {}

    # ---- knowledge bases --------------------------------------------------
    def list(self) -> list[KnowledgeBase]:
        return self.repo.list()

    def get(self, kb_id: str) -> Optional[KnowledgeBase]:
        return self.repo.get(kb_id)

    def create(self, name: str, description: str = "") -> KnowledgeBase:
        now = time.time()
        kb = KnowledgeBase(
            id=f"{_slug(name)}-{uuid.uuid4().hex[:6]}", name=name.strip()[:120],
            description=description.strip()[:1000], created_at=now, updated_at=now,
        )
        self.repo.save(kb)
        return kb

    def delete(self, kb_id: str) -> bool:
        self._index.pop(kb_id, None)
        return self.repo.delete(kb_id)

    # ---- documents --------------------------------------------------------
    def add_file(self, kb_id: str, filename: str, data: bytes) -> KBDocument:
        if len(data) > MAX_FILE_BYTES:
            raise ParseError(f"file too large (max {MAX_FILE_BYTES // (1024 * 1024)} MB)")
        kind, text = extract_text(filename, data)
        return self._add(kb_id, filename, kind, text)

    def add_text(self, kb_id: str, title: str, text: str) -> KBDocument:
        return self._add(kb_id, title.strip() or "Pasted text", "text", text)

    def _add(self, kb_id: str, name: str, kind: str, text: str) -> KBDocument:
        kb = self.repo.get(kb_id)
        if not kb:
            raise KeyError(kb_id)
        text = normalize(text)[:MAX_DOC_CHARS]
        if len(text) < 20:
            raise ParseError("document has no usable text")
        chunks = chunk_text(text)
        doc_id = f"{_slug(name, 24)}-{uuid.uuid4().hex[:6]}"
        self.repo.save_doc(kb_id, KBDocumentContent(id=doc_id, name=name, text=text, chunks=chunks))
        meta = KBDocument(id=doc_id, name=name[:200], kind=kind, chars=len(text), chunks=len(chunks), created_at=time.time())
        kb.documents.append(meta)
        kb.updated_at = time.time()
        self.repo.save(kb)
        return meta

    def delete_document(self, kb_id: str, doc_id: str) -> bool:
        kb = self.repo.get(kb_id)
        if not kb or not any(d.id == doc_id for d in kb.documents):
            return False
        kb.documents = [d for d in kb.documents if d.id != doc_id]
        kb.updated_at = time.time()
        self.repo.delete_doc(kb_id, doc_id)
        self.repo.save(kb)
        return True

    def get_chunk(self, kb_id: str, doc_id: str, index: int) -> Optional[tuple[str, str]]:
        doc = self.repo.get_doc(kb_id, doc_id)
        if not doc or not (0 <= index < len(doc.chunks)):
            return None
        return doc.name, doc.chunks[index]

    # ---- retrieval --------------------------------------------------------
    def _get_index(self, kb: KnowledgeBase):
        cached = self._index.get(kb.id)
        if cached and cached[0] == kb.updated_at:
            return cached[1], cached[2]
        refs: list[tuple[str, str, int, int, str]] = []
        for meta in kb.documents:
            doc = self.repo.get_doc(kb.id, meta.id)
            if not doc:
                continue
            for i, ch in enumerate(doc.chunks):
                # Prefix the doc name so titles contribute to matching.
                refs.append((doc.id, doc.name, i, len(doc.chunks), ch))
        index = BM25([f"{r[1]}\n{r[4]}" for r in refs])
        self._index[kb.id] = (kb.updated_at, index, refs)
        return index, refs

    def search(self, kb_id: str, query: str, k: int = 6) -> list[KBHit]:
        kb = self.repo.get(kb_id)
        if not kb:
            raise KeyError(kb_id)
        index, refs = self._get_index(kb)
        return [
            KBHit(doc_id=refs[i][0], doc_name=refs[i][1], chunk_index=refs[i][2], chunk_total=refs[i][3],
                  score=round(score, 3), text=refs[i][4])
            for i, score in index.search(query, k)
        ]

    @staticmethod
    def chunk_url(kb_id: str, doc_id: str, index: int) -> str:
        return f"/api/kb/{kb_id}/documents/{doc_id}/chunks/{index}"


_service: Optional[KBService] = None


def get_kb_service() -> KBService:
    global _service
    if _service is None:
        _service = KBService(KBRepository(get_settings().data_dir))
    return _service
