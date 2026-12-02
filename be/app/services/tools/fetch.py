"""Fetch a URL and extract readable text."""
from __future__ import annotations

import re

import httpx
from bs4 import BeautifulSoup

from app.core.config import get_settings

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 research-agent",
    "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
    "Accept-Language": "en-US,en;q=0.8",
}


class FetchError(Exception):
    pass


async def fetch_url(url: str) -> dict:
    if not url.startswith(("http://", "https://")):
        raise FetchError("only http(s) URLs are supported")
    async with httpx.AsyncClient(headers=_HEADERS, follow_redirects=True, timeout=20.0) as client:
        try:
            r = await client.get(url)
        except httpx.HTTPError as e:
            raise FetchError(f"network error: {type(e).__name__}") from e
    if r.status_code >= 400:
        raise FetchError(f"HTTP {r.status_code}")
    ctype = r.headers.get("content-type", "").lower()
    if "pdf" in ctype:
        raise FetchError("PDF content not supported; rely on search snippets or find an HTML version")
    if "html" not in ctype and "text" not in ctype and "json" not in ctype:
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
    text = re.sub(r"\n{2,}", "\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text).strip()
    if len(text) < 200:
        raise FetchError("page has little readable text (likely JS-rendered or blocked)")
    limit = get_settings().fetch_max_chars
    return {"url": str(r.url), "title": title, "text": text[:limit], "truncated": len(text) > limit}
