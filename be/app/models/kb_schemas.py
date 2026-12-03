"""Domain models for knowledge bases (the M in MVC)."""
from __future__ import annotations

from pydantic import BaseModel, Field


class KBDocument(BaseModel):
    id: str
    name: str
    kind: str                 # txt, md, pdf, docx, html, csv, json, text
    chars: int
    chunks: int
    created_at: float


class KnowledgeBase(BaseModel):
    id: str
    name: str
    description: str = ""
    created_at: float
    updated_at: float
    documents: list[KBDocument] = Field(default_factory=list)

    @property
    def chunk_count(self) -> int:
        return sum(d.chunks for d in self.documents)

    @property
    def char_count(self) -> int:
        return sum(d.chars for d in self.documents)


class KBDocumentContent(BaseModel):
    id: str
    name: str
    text: str
    chunks: list[str]


class KBHit(BaseModel):
    doc_id: str
    doc_name: str
    chunk_index: int
    chunk_total: int
    score: float
    text: str
