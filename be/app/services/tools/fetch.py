"""Fetch a URL and extract readable text (HTML, plain text/JSON, PDF; PubMed and openFDA handled specially)."""
from __future__ import annotations

import asyncio
import io
import re
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.core.config import get_settings

# A regular desktop browser profile: some sites refuse requests that look like bots.
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) "
                  "Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
}
_RETRY_STATUS = {429, 500, 502, 503, 504}
MAX_BYTES = 15 * 1024 * 1024
MAX_PDF_PAGES = 40
_PUBMED = re.compile(r"^https?://(?:www\.)?pubmed\.ncbi\.nlm\.nih\.gov/(\d+)/?", re.I)
_EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"


class FetchError(Exception):
    pass


async def _get(client: httpx.AsyncClient, url: str, **kw) -> httpx.Response:
    """GET with one retry for transient failures (network errors, 429, 5xx)."""
    for attempt in (1, 2):
        try:
            r = await client.get(url, **kw)
        except httpx.HTTPError as e:
            if attempt == 2:
                raise FetchError(f"network error: {type(e).__name__}") from e
        else:
            if r.status_code not in _RETRY_STATUS or attempt == 2:
                return r
        await asyncio.sleep(1.5)
    raise FetchError("unreachable")  # pragma: no cover


def _result(url: str, title: str, text: str, limit: int) -> dict:
    text = re.sub(r"\n{2,}", "\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text).strip()
    return {"url": url, "title": title, "text": text[:limit], "truncated": len(text) > limit}


def _pdf_text(data: bytes, url: str) -> tuple[str, str]:
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(data))
    except Exception as e:
        raise FetchError(f"could not open PDF: {type(e).__name__}") from e
    pages = []
    for page in reader.pages[:MAX_PDF_PAGES]:
        try:
            pages.append(page.extract_text() or "")
        except Exception:
            continue
    text = "\n".join(pages)
    if len(text.strip()) < 200:
        raise FetchError("PDF has no extractable text (probably a scanned image)")
    title = ""
    try:
        title = (reader.metadata.title or "").strip() if reader.metadata else ""
    except Exception:
        pass
    more = f"\n[PDF has {len(reader.pages)} pages; first {MAX_PDF_PAGES} read]" if len(reader.pages) > MAX_PDF_PAGES else ""
    return title or urlparse(url).path.rsplit("/", 1)[-1], text + more


async def _pubmed(client: httpx.AsyncClient, pmid: str, url: str, limit: int) -> dict:
    """PubMed pages are rendered for browsers; NCBI's free E-utilities return the abstract as text."""
    r = await _get(client, _EUTILS, params={"db": "pubmed", "id": pmid, "rettype": "abstract", "retmode": "text",
                                            "tool": "research-assistant"})
    if r.status_code >= 400 or len(r.text.strip()) < 100:
        raise FetchError(f"PubMed abstract unavailable (HTTP {r.status_code})")
    body = r.text.strip()
    title = next((ln.strip() for ln in body.split("\n\n")[1:2]), "") or f"PubMed {pmid}"
    return _result(url, title[:300], f"PubMed abstract (PMID {pmid}, via NCBI E-utilities)\n\n{body}", limit)


async def fetch_url(url: str, max_chars: int | None = None) -> dict:
    if not url.startswith(("http://", "https://")):
        raise FetchError("only http(s) URLs are supported")
    s = get_settings()
    limit = max_chars or s.fetch_max_chars
    async with httpx.AsyncClient(headers=_HEADERS, follow_redirects=True, timeout=s.fetch_timeout_s) as client:
        m = _PUBMED.match(url)
        if m:
            return await _pubmed(client, m.group(1), url, limit)
        r = await _get(client, url)

    host = urlparse(str(r.url)).netloc.lower()
    # openFDA answers a query with no results with 404 NOT_FOUND — that is a valid "no matching records" result.
    if host == "api.fda.gov" and r.status_code == 404 and "no matches" in r.text.lower():
        return _result(str(r.url), "openFDA: no matching records",
                       "openFDA returned NOT_FOUND (\"No matches found\") for this query: no record in this openFDA "
                       f"dataset matches the search/filter in the URL.\nQuery URL: {r.url}\nThis is evidence that the "
                       "dataset had no matching record when checked; it says nothing about other datasets or sources.",
                       limit)
    if r.status_code >= 400:
        raise FetchError(f"HTTP {r.status_code}")
    if len(r.content) > MAX_BYTES:
        raise FetchError("file too large to read")

    ctype = r.headers.get("content-type", "").lower()
    if "pdf" in ctype or r.content[:5] == b"%PDF-":
        title, text = await asyncio.to_thread(_pdf_text, r.content, str(r.url))
        return _result(str(r.url), title, text, limit)
    if "html" not in ctype and "text" not in ctype and "json" not in ctype and "xml" not in ctype:
        raise FetchError(f"unsupported content type: {ctype or 'unknown'}")

    title = ""
    if "html" in ctype:
        soup = BeautifulSoup(r.text, "html.parser")
        if soup.title and soup.title.string:
            title = soup.title.string.strip()
        for tag in soup(["script", "style", "noscript", "nav", "footer", "header", "aside", "form", "svg", "iframe"]):
            tag.decompose()
        main = soup.find("main") or soup.find("article") or soup.body or soup
        text = main.get_text("\n", strip=True)
    else:
        text = r.text
    if len(text.strip()) < 200:
        raise FetchError("page has little readable text (likely JS-rendered or blocked)")
    return _result(str(r.url), title, text, limit)
