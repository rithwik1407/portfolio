"""Fixtures. The fake model is scripted per test, so every failure path is exercised without a key."""

import hashlib
import json
import math
import os

import pytest
from fastapi.testclient import TestClient

from app.agents.service import Assistant
from app.core.config import Settings
from app.db.migrate import migrate
from app.db.session import create_db_engine, create_session_factory
from app.knowledge.chunks import build_chunks
from app.knowledge.lexical import tokens
from app.knowledge.retriever import Retriever
from app.llm.base import LLMError, ToolCall
from app.main import create_app
from app.portfolio.loader import load_portfolio
from app.portfolio.schema import Project

POSTGRES_URL = os.environ.get("TEST_POSTGRES_URL")


class FakeLLM:
    """Plays back scripted replies. An exception in the script is raised."""

    def __init__(self, texts=None, structured=None, tool_calls=None):
        self.script = {
            "text": list(texts or []),
            "structured": list(structured or []),
            "tool_calls": list(tool_calls or []),
        }
        self.prompts: list[tuple[str, str]] = []

    def _next(self, method: str, prompt: str):
        self.prompts.append((method, prompt))
        if not self.script[method]:
            raise LLMError(f"nothing scripted for {method}")
        value = self.script[method].pop(0)
        if isinstance(value, Exception):
            raise value
        return value, 100

    async def text(self, system, prompt):
        return self._next("text", prompt)

    async def structured(self, system, prompt, schema):
        return self._next("structured", prompt)

    async def tool_calls(self, system, prompt, tools):
        return self._next("tool_calls", prompt)


class HashEmbedder:
    """A deterministic bag-of-words vector: enough to test the pgvector path, not a quality measure."""

    model = "test-hash"

    def __init__(self):
        self.calls = 0

    def embed(self, text, *, is_query):
        self.calls += 1
        vector = [0.0] * 768
        for t in tokens(text):
            vector[int(hashlib.md5(t.encode()).hexdigest(), 16) % 768] += 1.0
        norm = math.sqrt(sum(v * v for v in vector)) or 1.0
        return [v / norm for v in vector]


def call(name, **arguments):
    return ToolCall(name, arguments)


def make_settings(tmp_path, **overrides):
    values = {
        "database_url": f"sqlite:///{tmp_path / 'test.db'}",
        "gemini_api_key": None,
        "chat_rate_limit_per_minute": 1000,
        "chat_rate_limit_per_day": 100_000,
        "read_rate_limit_per_minute": 1000,
    }
    return Settings(_env_file=None, **(values | overrides))


@pytest.fixture(scope="session")
def pf():
    """The real portfolio plus one project with no details, to keep the missing-facts behaviour covered."""
    real = load_portfolio(Settings(_env_file=None).content_dir)
    blank = {
        "slug": "blank-demo",
        "order": 99,
        "name": "Blank Demo",
        "category": "Test",
        "summary": "No details yet.",
        "status": None,
        "repoUrl": None,
        "demoUrl": None,
        "thumbnail": {"src": "/x.svg", "alt": "x"},
        "screenshots": [],
        "overview": None,
        "problem": None,
        "solution": None,
        "contribution": None,
        "team": None,
        "technologies": [],
        "features": [],
        "challenges": [],
        "architecture": None,
        "source": "test",
    }
    return real.model_copy(update={"projects": [*real.projects, Project.model_validate(blank)]})


@pytest.fixture(scope="session")
def retriever(pf):
    return Retriever(build_chunks(pf))


@pytest.fixture
def make_assistant(tmp_path, pf, retriever):
    def build(llm=None, **overrides):
        settings = make_settings(tmp_path, **overrides)
        migrate(settings.database_url)
        return Assistant(settings, pf, retriever, create_session_factory(create_db_engine(settings.database_url)), llm)

    return build


async def collect(assistant, question, session_id=None):
    events = [e async for e in assistant.ask(question, session_id)]
    final = next(d for n, d in events if n == "final")
    return final, [d for n, d in events if n == "step"], events


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(make_settings(tmp_path))) as c:
        yield c


def read_sse(response):
    out = []
    for block in response.text.strip().split("\n\n"):
        name, data = block.split("\n", 1)
        out.append((name.removeprefix("event: "), json.loads(data.removeprefix("data: "))))
    return out
