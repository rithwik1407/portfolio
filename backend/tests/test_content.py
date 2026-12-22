import json

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.portfolio.loader import load_portfolio
from app.portfolio.schema import Project


def test_missing_facts_are_explicit_not_invented(retriever):
    assert retriever.get("project:blank-demo:architecture").missing
    assert "has not been added" in retriever.get("project:blank-demo:technologies").text
    assert retriever.get("experience:none").missing, "volunteering must not be presented as a job"


def test_only_the_chosen_projects_are_published():
    published = load_portfolio(Settings(_env_file=None).content_dir).projects
    assert [p.slug for p in published] == ["squadsync", "kubernetes-ids", "morning-pulse-ai", "neurofs"]


def test_broken_architecture_reference_is_rejected(pf):
    data = json.loads(pf.projects[0].model_dump_json(by_alias=True))
    data["architecture"]["edges"][0]["to"] = "nowhere"
    with pytest.raises(ValidationError, match="unknown node"):
        Project.model_validate(data)
