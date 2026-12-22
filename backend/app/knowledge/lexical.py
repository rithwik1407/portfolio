"""BM25 keyword search. Works with no model, no key and no database."""

import math
import re
from collections import Counter

from app.knowledge.chunks import Chunk

STOP = set(
    "a about all an and any are as at be by can could did do does for from give has have he her him his how i in "
    "into is it its me more my of on or our please rithwik akula she show tell that the their them there these "
    "they this to us used use using was what when where which who why will with would you your explain describe "
    "project projects not".split()
)
SYNONYMS = {
    "ml": ["ai"],
    "llm": ["ai", "gemini"],
    "k8s": ["kubernetes"],
    "postgres": ["postgresql"],
    "js": ["javascript"],
    "job": ["experience"],
    "employer": ["experience"],
    "internship": ["experience", "internships"],
    "award": ["achievement", "winner", "finalist"],
    "hackathon": ["finalist", "winner"],
    "college": ["education", "study"],
    "university": ["education", "study"],
    "degree": ["education", "study"],
    "contact": ["email", "linkedin"],
    "agentic": ["agent"],
    "stack": ["technologies", "built"],
    "agents": ["agent"],
    "sorting": ["grouping"],
}


def tokens(text: str) -> list[str]:
    out = []
    for word in re.findall(r"[a-z0-9+#.]+", text.lower()):
        word = word.strip(".")
        if not word or word in STOP:
            continue
        out.append(word[:-1] if len(word) > 4 and word.endswith("s") and not word.endswith("ss") else word)
    return out


class LexicalIndex:
    def __init__(self, chunks: list[Chunk], k1: float = 1.4, b: float = 0.6) -> None:
        self._chunks = chunks
        self._docs = [Counter(tokens(f"{c.title} {c.title} {c.text}")) for c in chunks]
        self._lengths = [sum(d.values()) for d in self._docs]
        self._average = sum(self._lengths) / max(1, len(self._lengths))
        df = Counter(t for d in self._docs for t in d)
        n = len(chunks)
        self._idf = {t: math.log(1 + (n - c + 0.5) / (c + 0.5)) for t, c in df.items()}
        self._k1, self._b = k1, b

    def search(self, query: str, kinds: set[str] | None = None) -> list[tuple[Chunk, float]]:
        base = tokens(query)
        extra = [t for w in base for s in SYNONYMS.get(w, []) for t in tokens(s)]
        weights = Counter({t: 1.0 for t in base})
        for t in extra:
            weights.setdefault(t, 0.6)
        scored = []
        for chunk, doc, length in zip(self._chunks, self._docs, self._lengths, strict=True):
            if kinds and chunk.kind not in kinds:
                continue
            score = 0.0
            for term, weight in weights.items():
                tf = doc.get(term, 0)
                if tf:
                    norm = tf + self._k1 * (1 - self._b + self._b * length / self._average)
                    score += weight * self._idf[term] * tf * (self._k1 + 1) / norm
            if score > 0:
                scored.append((chunk, score))
        return sorted(scored, key=lambda x: -x[1])

    def coverage(self, query: str) -> float:
        """Share of the query's meaningful words that occur anywhere in the portfolio."""
        words = tokens(query)
        return sum(w in self._idf or w in SYNONYMS for w in words) / len(words) if words else 0.0
