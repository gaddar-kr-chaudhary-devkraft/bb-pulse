"""Tiny dependency-free BM25 index for knowledge-base retrieval."""
from __future__ import annotations

import math
import re
from collections import Counter

_STOP = set(
    "a an and are as at be but by for from has have if in into is it its of on or that the their there these this "
    "to was were will with what which who how when where why does do did can could should would about than then "
    "also our your you we they them i me my".split()
)
_TOKEN = re.compile(r"[a-z0-9][a-z0-9._%-]*")


def tokenize(text: str) -> list[str]:
    toks = []
    for t in _TOKEN.findall(text.lower()):
        t = t.strip("._-")
        if t and t not in _STOP and len(t) > 1:
            toks.append(t)
            if t.endswith("s") and len(t) > 3:  # crude plural folding
                toks.append(t[:-1])
    return toks


class BM25:
    def __init__(self, docs: list[str], k1: float = 1.5, b: float = 0.75):
        self.k1, self.b = k1, b
        self.tfs = [Counter(tokenize(d)) for d in docs]
        self.lens = [sum(tf.values()) for tf in self.tfs]
        self.avgdl = (sum(self.lens) / len(self.lens)) if self.lens else 0.0
        df: Counter = Counter()
        for tf in self.tfs:
            df.update(tf.keys())
        n = len(docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def search(self, query: str, k: int = 6) -> list[tuple[int, float]]:
        q = set(tokenize(query))
        if not q or not self.tfs:
            return []
        scores = []
        for i, tf in enumerate(self.tfs):
            s = 0.0
            dl = self.lens[i] or 1
            for t in q:
                f = tf.get(t)
                if not f:
                    continue
                s += self.idf[t] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * dl / (self.avgdl or 1)))
            if s > 0:
                scores.append((i, s))
        scores.sort(key=lambda x: x[1], reverse=True)
        return scores[:k]
