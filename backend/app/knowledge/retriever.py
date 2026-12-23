"""Hybrid retrieval: BM25 always, pgvector when embeddings exist, merged by reciprocal rank."""

import logging
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from typing import Protocol

from sqlalchemy import select, text

from app.db.models import KnowledgeChunkRow
from app.db.session import SessionFactory
from app.knowledge.chunks import Chunk
from app.knowledge.lexical import LexicalIndex

log = logging.getLogger("bitfolio.retrieval")
RRF_K = 60
EMBED_SECONDS = 2.5  # keyword results are ready at once, so a slow embedding is not worth waiting for
_embedding_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="embed")
MAX_VECTOR_DISTANCE = 0.55  # cosine distance; further away than this is treated as unrelated


class Embedder(Protocol):
    model: str

    def embed(self, text: str, *, is_query: bool) -> list[float]: ...


class Retriever:
    def __init__(
        self,
        chunks: list[Chunk],
        sessions: SessionFactory | None = None,
        embedder: Embedder | None = None,
        max_distance: float = MAX_VECTOR_DISTANCE,
    ) -> None:
        self.chunks = {c.id: c for c in chunks}
        self.index = LexicalIndex(chunks)
        self._sessions, self._embedder, self._max_distance = sessions, embedder, max_distance

    def get(self, chunk_id: str) -> Chunk | None:
        return self.chunks.get(chunk_id)

    def with_prefix(self, prefix: str) -> list[Chunk]:
        return [c for c in self.chunks.values() if c.id.startswith(prefix)]

    def _vector_ids(self, query: str, limit: int) -> list[str]:
        if not (self._sessions and self._embedder):
            return []
        try:
            with self._sessions() as db:
                if db.get_bind().dialect.name != "postgresql":
                    return []
                if not db.scalar(select(KnowledgeChunkRow.id).where(KnowledgeChunkRow.embedding.is_not(None)).limit(1)):
                    return []
                vector = str(_embedding_pool.submit(self._embedder.embed, query, is_query=True).result(EMBED_SECONDS))
                rows = db.execute(
                    text(
                        "SELECT id FROM knowledge_chunks WHERE embedding IS NOT NULL AND embedding_model = :m "
                        "AND embedding <=> CAST(:v AS vector) < :d "
                        "ORDER BY embedding <=> CAST(:v AS vector) LIMIT :n"
                    ),
                    {"v": vector, "m": self._embedder.model, "d": self._max_distance, "n": limit},
                )
                return [r.id for r in rows]
        except Exception as exc:  # a failing vector search must not take keyword search down with it
            log.warning("vector search unavailable, using keywords only", extra={"reason": type(exc).__name__})
            return []

    def search(self, query: str, kinds: set[str] | None = None, limit: int = 4) -> list[Chunk]:
        ranked = [c.id for c, _ in self.index.search(query, kinds)[: limit * 3]]
        vector = [
            i
            for i in self._vector_ids(query, limit * 4)
            if i in self.chunks and (not kinds or self.chunks[i].kind in kinds)
        ]
        scores: dict[str, float] = defaultdict(float)
        for ids in (ranked, vector):
            for rank, chunk_id in enumerate(ids):
                scores[chunk_id] += 1 / (RRF_K + rank)
        best = sorted(scores, key=lambda i: -scores[i])[:limit]
        return [self.chunks[i] for i in best]
