"""Keyword retrieval quality on questions with known answers, and the pgvector path on a real PostgreSQL."""

import pytest

from app.db.migrate import migrate
from app.db.models import Base, KnowledgeChunkRow
from app.db.session import create_db_engine, create_session_factory
from app.knowledge.chunks import build_chunks
from app.knowledge.retriever import Retriever
from app.portfolio.repository import embed_missing, sync_portfolio
from tests.conftest import POSTGRES_URL, HashEmbedder

GOLD = [
    ("How are articles ranked for relevance?", "project:morning-pulse-ai"),
    ("chat answers with citations from retrieved articles", "project:morning-pulse-ai"),
    ("PDF and scheduled email delivery", "project:morning-pulse-ai"),
    ("send room details only to selected players", "project:squadsync"),
    ("WhatsApp alerts before a match", "project:squadsync"),
    ("create matches from a schedule photo", "project:squadsync"),
    ("how duplicate alerts are avoided", "project:squadsync"),
    ("organise documents into folders by meaning", "project:neurofs"),
    ("undo a file move", "project:neurofs"),
    ("3D map of files", "project:neurofs"),
    ("workspace entropy", "project:neurofs"),
    ("deploying decoys for attackers", "project:kubernetes-ids"),
    ("port scan detection", "project:kubernetes-ids"),
    ("macro F1 on CIC-IDS2017", "project:kubernetes-ids"),
    ("adaptive capture window", "project:kubernetes-ids"),
    ("Kubernetes and Docker skills", "skill:engineering"),
    ("MySQL", "skill:databases"),
    ("Spring Boot", "skill:backend"),
    ("PyTorch", "skill:ai-ml"),
    ("college degree", "profile:education"),
    ("email address", "profile:contact"),
    ("CodeNyx hackathon", "achievement:codenyx"),
    ("placement at Bristol Myers Squibb", "experience:bristol-myers-squibb"),
    ("Krithothon", "achievement:krithothon-4"),
    ("Coursera machine learning course", "achievement:certifications"),
    ("technical student club coordinator", "experience:krithomedh"),
    ("internship experience", "experience"),
]


def test_recall_and_rank(retriever, record_property):
    ranks = []
    for question, expected in GOLD:
        ids = [c.id for c in retriever.search(question, limit=4)]
        ranks.append(next((i for i, x in enumerate(ids, 1) if x.startswith(expected)), 0))
    recall = sum(r > 0 for r in ranks) / len(ranks)
    mrr = sum(1 / r for r in ranks if r) / len(ranks)
    misses = [q for (q, _), r in zip(GOLD, ranks, strict=True) if not r]
    print(f"\nkeyword retrieval: recall@4={recall:.2f} mrr={mrr:.2f} n={len(GOLD)} misses={misses}")
    assert recall >= 0.95 and mrr >= 0.85


def test_unrelated_question_finds_nothing(retriever):
    assert retriever.search("quantum gravity recipe") == []


@pytest.fixture
def postgres():
    if not POSTGRES_URL:
        pytest.skip("set TEST_POSTGRES_URL to run against PostgreSQL with pgvector")
    url = POSTGRES_URL.replace("postgresql://", "postgresql+psycopg://")
    engine = create_db_engine(url)
    Base.metadata.drop_all(engine)
    with engine.begin() as c:
        c.exec_driver_sql("DROP TABLE IF EXISTS alembic_version")
    migrate(url)  # not str(engine.url), which masks the password
    yield create_session_factory(engine)
    engine.dispose()


def test_pgvector_search_finds_what_keywords_alone_rank(postgres, pf):
    chunks, embedder = build_chunks(pf), HashEmbedder()
    with postgres() as db:
        assert sync_portfolio(db, pf, chunks) is True
        assert embed_missing(db, embedder) == len(chunks)
        assert embed_missing(db, embedder) == 0
        assert sync_portfolio(db, pf, chunks) is False
    r = Retriever(chunks, postgres, embedder, max_distance=0.95)
    assert r._vector_ids("journaled moves undo crash recovery", 3)[0].startswith("project:neurofs")
    assert Retriever(chunks, postgres, embedder)._vector_ids("zzzz qqqq", 3) == []
    assert r.search("deception decoys", limit=2)[0].id.startswith("project:kubernetes-ids")


def test_changed_text_is_embedded_again(postgres, pf):
    chunks, embedder = build_chunks(pf), HashEmbedder()
    changed = pf.model_copy(deep=True)
    changed.profile.bio += " Updated."
    with postgres() as db:
        sync_portfolio(db, pf, chunks)
        embed_missing(db, embedder)
        sync_portfolio(db, changed, build_chunks(changed))
        assert db.get(KnowledgeChunkRow, "profile:introduction").embedding is None
        assert embed_missing(db, embedder) == 1


def test_vector_failure_falls_back_to_keywords(postgres, pf):
    class Broken(HashEmbedder):
        def embed(self, text, *, is_query):
            if is_query:
                raise RuntimeError("quota")
            return super().embed(text, is_query=is_query)

    chunks = build_chunks(pf)
    with postgres() as db:
        sync_portfolio(db, pf, chunks)
        embed_missing(db, Broken())
    assert Retriever(chunks, postgres, Broken()).search("port sweep")[0].id.startswith("project:kubernetes-ids")
