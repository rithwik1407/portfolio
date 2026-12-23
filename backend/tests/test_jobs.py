"""An answer keeps going when the visitor's connection doesn't."""

import asyncio
import uuid

from app.agents.jobs import Jobs
from tests.conftest import read_sse


async def slow_answer(log):
    log.append("started")
    yield "session", {"sessionId": "s"}
    await asyncio.sleep(0.05)
    yield "final", {"answer": "done"}
    log.append("finished")


async def test_work_continues_after_the_reader_leaves_and_can_be_replayed():
    jobs, log = Jobs(), []
    reader = jobs.attach("a", lambda: slow_answer(log)).follow()
    assert (await anext(reader))[0] == "session"
    await reader.aclose()  # the phone went to sleep
    await asyncio.sleep(0.1)
    assert log == ["started", "finished"]
    replay = [name async for name, _ in jobs.attach("a", lambda: slow_answer(log)).follow()]
    assert replay == ["session", "final"] and log.count("started") == 1


async def test_failure_becomes_an_error_event():
    async def broken():
        yield "session", {}
        raise RuntimeError("boom")

    assert [n async for n, _ in Jobs().attach("b", broken).follow()] == ["session", "error"]


async def test_old_jobs_are_forgotten(monkeypatch):
    monkeypatch.setattr("app.agents.jobs.KEEP_SECONDS", -1)
    jobs, log = Jobs(), []
    async for _ in jobs.attach("a", lambda: slow_answer(log)).follow():
        pass
    async for _ in jobs.attach("a", lambda: slow_answer(log)).follow():
        pass
    assert log.count("started") == 2


def test_same_request_id_gives_one_answer_and_one_saved_turn(client):
    body = {"message": "Explain SquadSync", "requestId": str(uuid.uuid4())}
    first, second = (read_sse(client.post("/api/ai/chat", json=body)) for _ in range(2))
    assert first == second
    saved = client.get(f"/api/ai/sessions/{first[-1][1]['sessionId']}").json()
    assert len(saved["messages"]) == 2
