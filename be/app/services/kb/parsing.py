"""Turn uploaded files into plain text and retrieval chunks."""
from __future__ import annotations

import html
import io
import re
import zipfile
from pathlib import Path

from bs4 import BeautifulSoup

TEXT_EXT = {".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".log", ".yaml", ".yml", ".xml", ".rst"}
SUPPORTED_EXT = TEXT_EXT | {".html", ".htm", ".pdf", ".docx"}


class ParseError(Exception):
    pass


def _decode(data: bytes) -> str:
    for enc in ("utf-8", "utf-16", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def extract_text(filename: str, data: bytes) -> tuple[str, str]:
    """Returns (kind, text)."""
    ext = Path(filename).suffix.lower()
    if ext in TEXT_EXT:
        return ext.lstrip("."), _decode(data)
    if ext in (".html", ".htm"):
        soup = BeautifulSoup(_decode(data), "html.parser")
        for t in soup(["script", "style", "noscript"]):
            t.decompose()
        return "html", soup.get_text("\n", strip=True)
    if ext == ".pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(io.BytesIO(data))
            pages = [(p.extract_text() or "") for p in reader.pages]
        except Exception as e:  # noqa: BLE001
            raise ParseError(f"could not read PDF: {type(e).__name__}") from e
        text = "\n\n".join(pages)
        if len(text.strip()) < 20:
            raise ParseError("PDF has no extractable text (scanned images are not supported)")
        return "pdf", text
    if ext == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                xml = z.read("word/document.xml").decode("utf-8", errors="replace")
        except Exception as e:  # noqa: BLE001
            raise ParseError("could not read DOCX") from e
        paras = []
        for p in re.split(r"</w:p>", xml):
            txt = "".join(re.findall(r"<w:t[^>]*>(.*?)</w:t>", p, re.S))
            if txt.strip():
                paras.append(html.unescape(txt))
        return "docx", "\n\n".join(paras)
    raise ParseError(f"unsupported file type '{ext or filename}'. Supported: {', '.join(sorted(SUPPORTED_EXT))}")


def normalize(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def chunk_text(text: str, size: int = 1200, overlap: int = 200) -> list[str]:
    """Paragraph-aware chunking with a small overlap so facts spanning boundaries stay retrievable."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    cur = ""
    for p in paras:
        while len(p) > size:
            if cur:
                chunks.append(cur)
                cur = ""
            cut = p.rfind(" ", 0, size)
            cut = cut if cut > size // 2 else size
            chunks.append(p[:cut].strip())
            p = p[max(0, cut - overlap):].strip()
        if cur and len(cur) + len(p) + 2 > size:
            chunks.append(cur)
            tail = cur[-overlap:]
            tail = tail[tail.find(" ") + 1:] if " " in tail else tail
            cur = f"{tail}\n\n{p}"
        else:
            cur = f"{cur}\n\n{p}" if cur else p
    if cur:
        chunks.append(cur)
    return chunks
