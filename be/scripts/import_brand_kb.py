"""Import a brand wiki folder (Markdown pages) into a knowledge base via the API.

Usage (from be/):
    ../.venv/bin/python scripts/import_brand_kb.py                      # local backend, Mounjaro wiki
    ../.venv/bin/python scripts/import_brand_kb.py --api https://bb-pulse.onrender.com
    ../.venv/bin/python scripts/import_brand_kb.py --dir brand/mounjaro/markdown --name "Mounjaro Source Docs"

Re-running with the same --name replaces that knowledge base (pass --keep to add a new one instead).
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import httpx

BE_DIR = Path(__file__).resolve().parents[1]
FRONTMATTER = re.compile(r"\A---\s*\n(.*?)\n---\s*\n", re.S)


def parse_page(path: Path, root: Path) -> tuple[str, str]:
    """Returns (document title, text). The YAML header becomes a short context line."""
    raw = path.read_text(encoding="utf-8", errors="replace")
    meta: dict[str, str] = {}
    m = FRONTMATTER.match(raw)
    if m:
        for line in m.group(1).splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip().lower()] = v.strip().strip("\"'")
        raw = raw[m.end():]
    rel = path.relative_to(root)
    section = rel.parts[0] if len(rel.parts) > 1 else ""
    title = meta.get("title") or path.stem.replace("-", " ").replace("_", " ").strip()
    name = f"{section} / {title}" if section else title
    header = [f"Page: {name}", f"File: {rel.as_posix()}"]
    for key in ("type", "sources", "updated"):
        if meta.get(key):
            header.append(f"{key.capitalize()}: {meta[key]}")
    return name[:200], "\n".join(header) + "\n\n" + raw.strip()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--api", default="http://127.0.0.1:8765", help="backend base URL")
    ap.add_argument("--dir", default="brand/mounjaro/wiki", help="folder of .md pages (relative to be/)")
    ap.add_argument("--name", default="Mounjaro Brand Wiki")
    ap.add_argument(
        "--description",
        default="Mounjaro brand wiki: brand plan & identity, claims and evidence, safety/PI, personas, "
        "patient & HCP journeys, market & payer landscape, promotional guardrails, market intelligence.",
    )
    ap.add_argument("--keep", action="store_true", help="do not replace an existing KB with the same name")
    args = ap.parse_args()

    root = (BE_DIR / args.dir).resolve() if not Path(args.dir).is_absolute() else Path(args.dir)
    pages = sorted(p for p in root.rglob("*.md") if p.is_file())
    if not pages:
        print(f"No .md files under {root}", file=sys.stderr)
        return 1

    api = args.api.rstrip("/")
    with httpx.Client(timeout=120) as c:
        c.get(f"{api}/api/health").raise_for_status()
        if not args.keep:
            for kb in c.get(f"{api}/api/kb").json():
                if kb["name"] == args.name:
                    c.delete(f"{api}/api/kb/{kb['id']}").raise_for_status()
                    print(f"Replaced existing KB {kb['id']}")
        kb = c.post(f"{api}/api/kb", json={"name": args.name, "description": args.description}).json()
        print(f"Created KB '{kb['name']}' ({kb['id']}) — importing {len(pages)} pages from {root}")

        failed = 0
        for p in pages:
            title, text = parse_page(p, root)
            r = c.post(f"{api}/api/kb/{kb['id']}/text", json={"title": title, "text": text})
            if r.status_code >= 400:
                failed += 1
                print(f"  ✗ {title}: {r.status_code} {r.text[:200]}")
            else:
                doc = r.json()["added"][0]
                print(f"  ✓ {title}  ({doc['chunks']} chunks)")

        final = c.get(f"{api}/api/kb/{kb['id']}").json()
        chunks = sum(d["chunks"] for d in final["documents"])
        print(f"\nDone: {len(final['documents'])} documents, {chunks} chunks, {failed} failed. KB id: {kb['id']}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
