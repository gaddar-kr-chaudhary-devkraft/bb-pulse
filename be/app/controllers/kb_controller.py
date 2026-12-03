"""Controllers for knowledge bases: CRUD, uploads, search preview."""
from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from app.services.kb.kb_service import KBService, get_kb_service
from app.services.kb.parsing import ParseError
from app.views import kb_view

router = APIRouter(prefix="/api/kb", tags=["knowledge-base"])


class CreateKBRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)


class AddTextRequest(BaseModel):
    title: str = Field(default="Pasted text", max_length=200)
    text: str = Field(min_length=20, max_length=2_000_000)


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    k: int = Field(default=6, ge=1, le=20)


def _kb_or_404(svc: KBService, kb_id: str):
    kb = svc.get(kb_id)
    if not kb:
        raise HTTPException(404, "knowledge base not found")
    return kb


@router.get("", response_model=list[kb_view.KnowledgeBaseView])
def list_kbs(svc: KBService = Depends(get_kb_service)):
    return [kb_view.kb(k) for k in svc.list()]


@router.post("", response_model=kb_view.KnowledgeBaseView, status_code=201)
def create_kb(body: CreateKBRequest, svc: KBService = Depends(get_kb_service)):
    return kb_view.kb(svc.create(body.name, body.description))


@router.get("/{kb_id}", response_model=kb_view.KnowledgeBaseView)
def get_kb(kb_id: str, svc: KBService = Depends(get_kb_service)):
    return kb_view.kb(_kb_or_404(svc, kb_id))


@router.delete("/{kb_id}")
def delete_kb(kb_id: str, svc: KBService = Depends(get_kb_service)):
    _kb_or_404(svc, kb_id)
    svc.delete(kb_id)
    return {"deleted": True}


@router.post("/{kb_id}/documents", response_model=kb_view.UploadResultView)
async def upload_documents(kb_id: str, files: list[UploadFile] = File(...), svc: KBService = Depends(get_kb_service)):
    _kb_or_404(svc, kb_id)
    added, errors = [], []
    for f in files:
        try:
            data = await f.read()
            added.append(svc.add_file(kb_id, f.filename or "upload", data))
        except ParseError as e:
            errors.append({"file": f.filename, "error": str(e)})
    return kb_view.UploadResultView(added=added, errors=errors, knowledge_base=kb_view.kb(_kb_or_404(svc, kb_id)))


@router.post("/{kb_id}/text", response_model=kb_view.UploadResultView)
def add_text(kb_id: str, body: AddTextRequest, svc: KBService = Depends(get_kb_service)):
    _kb_or_404(svc, kb_id)
    try:
        doc = svc.add_text(kb_id, body.title, body.text)
    except ParseError as e:
        raise HTTPException(400, str(e)) from e
    return kb_view.UploadResultView(added=[doc], errors=[], knowledge_base=kb_view.kb(_kb_or_404(svc, kb_id)))


@router.delete("/{kb_id}/documents/{doc_id}", response_model=kb_view.KnowledgeBaseView)
def delete_document(kb_id: str, doc_id: str, svc: KBService = Depends(get_kb_service)):
    _kb_or_404(svc, kb_id)
    if not svc.delete_document(kb_id, doc_id):
        raise HTTPException(404, "document not found")
    return kb_view.kb(_kb_or_404(svc, kb_id))


@router.get("/{kb_id}/documents/{doc_id}/chunks/{index}", response_class=PlainTextResponse)
def get_chunk(kb_id: str, doc_id: str, index: int, svc: KBService = Depends(get_kb_service)):
    """Citation target for knowledge-base sources."""
    _kb_or_404(svc, kb_id)
    hit = svc.get_chunk(kb_id, doc_id, index)
    if not hit:
        raise HTTPException(404, "chunk not found")
    name, text = hit
    return f"{name} — passage {index + 1}\n{'=' * 60}\n\n{text}\n"


@router.post("/{kb_id}/search", response_model=kb_view.SearchView)
def search(kb_id: str, body: SearchRequest, svc: KBService = Depends(get_kb_service)):
    _kb_or_404(svc, kb_id)
    return kb_view.SearchView(query=body.query, hits=svc.search(kb_id, body.query, body.k))
