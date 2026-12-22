"""Sync the content folder into the database, and read the portfolio back from it."""

import hashlib
import logging

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db import models as m
from app.knowledge.chunks import Chunk
from app.knowledge.retriever import Embedder
from app.portfolio.loader import content_hash
from app.portfolio.schema import Portfolio

log = logging.getLogger("bitfolio.portfolio")


def _json(model) -> dict:
    return model.model_dump(mode="json", by_alias=True)


def sync_portfolio(db: Session, pf: Portfolio, chunks: list[Chunk]) -> bool:
    """Returns True when something was written. Runs in one transaction."""
    digest = content_hash(pf)
    current = db.get(m.ProfileRow, 1)
    if current and current.content_hash == digest:
        return False
    for table in (m.ProjectTechnologyRow, m.ProjectRow, m.SkillRow, m.AchievementRow, m.ExperienceRow, m.ProfileRow):
        db.execute(delete(table))
    db.expire_all()
    db.add(m.ProfileRow(id=1, name=pf.profile.name, content_hash=digest, data=_json(pf.profile)))
    for p in pf.projects:
        db.add(
            m.ProjectRow(
                slug=p.slug,
                position=p.order,
                name=p.name,
                category=p.category,
                data=_json(p),
                technologies=[m.ProjectTechnologyRow(name=t.name, group=t.group) for t in p.technologies],
            )
        )
    position = 0
    for c in pf.skills:
        for s in c.skills:
            db.add(m.SkillRow(name=s, category_id=c.id, position=position))
            position += 1
    db.add_all(m.AchievementRow(id=a.id, position=i, data=_json(a)) for i, a in enumerate(pf.achievements))
    db.add_all(m.ExperienceRow(id=x.id, position=i, data=_json(x)) for i, x in enumerate(pf.experiences))

    existing = {r.id: r for r in db.scalars(select(m.KnowledgeChunkRow))}
    for chunk in chunks:
        text_hash = hashlib.sha256(chunk.text.encode()).hexdigest()
        row = existing.pop(chunk.id, None) or m.KnowledgeChunkRow(id=chunk.id)
        if row.text_hash != text_hash:
            row.embedding, row.embedding_model = None, None
        row.kind, row.title, row.text = chunk.kind, chunk.title, chunk.text
        row.source, row.url, row.text_hash = chunk.source, chunk.url, text_hash
        db.add(row)
    for stale in existing.values():
        db.delete(stale)
    db.commit()
    return True


def embed_missing(db: Session, embedder: Embedder) -> int:
    """Embed chunks that are new, changed or were embedded with another model."""
    rows = db.scalars(
        select(m.KnowledgeChunkRow).where(
            m.KnowledgeChunkRow.embedding.is_(None) | (m.KnowledgeChunkRow.embedding_model != embedder.model)
        )
    ).all()
    for row in rows:
        row.embedding = embedder.embed(f"title: {row.title} | text: {row.text}", is_query=False)
        row.embedding_model = embedder.model
        db.commit()  # keep progress if a later call hits a quota
    return len(rows)


def read_projects(db: Session) -> list[dict]:
    return list(db.scalars(select(m.ProjectRow.data).order_by(m.ProjectRow.position)))


def read_project(db: Session, slug: str) -> dict | None:
    return db.scalar(select(m.ProjectRow.data).where(m.ProjectRow.slug == slug))


def read_achievements(db: Session) -> list[dict]:
    return list(db.scalars(select(m.AchievementRow.data).order_by(m.AchievementRow.position)))
