"""Views for knowledge-base responses."""
from __future__ import annotations

from pydantic import BaseModel

from app.models.kb_schemas import KBDocument, KBHit, KnowledgeBase


class KnowledgeBaseView(BaseModel):
    id: str
    name: str
    description: str
    created_at: float
    updated_at: float
    documents: list[KBDocument]
    document_count: int
    chunk_count: int
    char_count: int


class UploadResultView(BaseModel):
    added: list[KBDocument]
    errors: list[dict]
    knowledge_base: KnowledgeBaseView


class SearchView(BaseModel):
    query: str
    hits: list[KBHit]


def kb(k: KnowledgeBase) -> KnowledgeBaseView:
    return KnowledgeBaseView(
        id=k.id, name=k.name, description=k.description, created_at=k.created_at, updated_at=k.updated_at,
        documents=sorted(k.documents, key=lambda d: d.created_at, reverse=True),
        document_count=len(k.documents), chunk_count=k.chunk_count, char_count=k.char_count,
    )
