"""Read and validate the content folder, the single source of truth for site and assistant."""

import hashlib
import json
from pathlib import Path

from app.portfolio.schema import Portfolio


def _read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def load_portfolio(content_dir: Path) -> Portfolio:
    projects = [_read(p) for p in sorted((content_dir / "projects").glob("*.json"))]
    return Portfolio.model_validate(
        {
            "profile": _read(content_dir / "profile.json"),
            "projects": sorted(projects, key=lambda p: p["order"]),
            "skills": _read(content_dir / "skills.json")["categories"],
            "achievements": _read(content_dir / "achievements.json")["achievements"],
            "experiences": _read(content_dir / "experience.json")["experiences"],
            "interview": _read(content_dir / "interview.json")["topics"],
        }
    )


def content_hash(portfolio: Portfolio) -> str:
    return hashlib.sha256(portfolio.model_dump_json().encode()).hexdigest()
