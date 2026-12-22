import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import make_settings, read_sse


def test_health_and_readiness(client):
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/ready").json() == {"status": "ok", "database": "ok", "assistant": "verified-text"}


def test_portfolio_endpoints(client):
    assert client.get("/api/profile").json()["name"] == "Akula Rithwik"
    projects = client.get("/api/projects").json()
    assert len(projects) == 4 and projects[0]["demoUrl"].startswith("https://squad-alert.vercel.app")
    assert client.get("/api/projects/kubernetes-ids").json()["architecture"]["nodes"]
    assert client.get("/api/projects/none").status_code == 404
    assert len(client.get("/api/skills").json()) == 6
    assert len(client.get("/api/achievements").json()) == 4


def test_chat_stream_and_session(client):
    response = client.post("/api/ai/chat", json={"message": "Explain SquadSync"})
    assert response.headers["content-type"].startswith("text/event-stream")
    events = read_sse(response)
    names = [n for n, _ in events]
    assert names[0] == "session" and names[-1] == "final" and "step" in names
    final = events[-1][1]
    assert "".join(d["text"] for n, d in events if n == "token") == final["answer"]
    saved = client.get(f"/api/ai/sessions/{final['sessionId']}").json()
    assert [m["role"] for m in saved["messages"]] == ["user", "assistant"]
    assert client.get(f"/api/ai/sessions/{uuid.uuid4()}").status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"message": "   "},
        {"message": "x" * 601},
        {"message": "hi", "sessionId": "not-a-uuid"},
        {"message": "hi", "role": "system"},
    ],
)
def test_chat_rejects_invalid_input(client, body):
    response = client.post("/api/ai/chat", json=body)
    assert response.status_code == 422 and response.json()["problems"]


def test_oversized_body_is_refused(client):
    assert client.post("/api/ai/chat", content=b"x" * 40_000).status_code == 413


def test_interview_flow(client):
    state = client.post("/api/ai/interview/start", json={"topicId": "python"}).json()
    question = state["question"]
    assert "modelAnswer" not in question and state["total"] == 3
    for n in range(1, 4):
        body = {
            "sessionId": state["sessionId"],
            "questionId": question["id"],
            "answer": "yield is lazy and saves memory",
        }
        result = client.post("/api/ai/interview/answer", json=body).json()
        assert result["number"] == n and result["feedback"]["modelAnswer"]
        assert client.post("/api/ai/interview/answer", json=body).status_code == 409
        question = result["nextQuestion"]
    assert question is None and result["pointsTotal"] >= 9


def test_interview_can_start_with_the_question_from_chat(client):
    state = client.post("/api/ai/interview/start", json={"topicId": "java", "questionId": "java-3"}).json()
    assert state["question"]["id"] == "java-3"
    assert client.post("/api/ai/interview/start", json={"topicId": "cobol"}).status_code == 404


def test_rate_limit(tmp_path):
    with TestClient(create_app(make_settings(tmp_path, chat_rate_limit_per_minute=2, trusted_proxy_count=1))) as c:

        def ask(forwarded):
            return c.post("/api/ai/chat", json={"message": "hello"}, headers={"X-Forwarded-For": forwarded}).status_code

        assert [ask("1.1.1.1") for _ in range(3)] == [200, 200, 429]
        assert ask("2.2.2.2") == 200
        assert ask("9.9.9.9, 1.1.1.1") == 429, "a forged first entry must not reset the limit"


def test_rate_limit_uses_the_platform_header(tmp_path):
    with TestClient(
        create_app(make_settings(tmp_path, chat_rate_limit_per_minute=1, client_ip_header="CF-Connecting-IP"))
    ) as c:

        def ask(ip, forwarded):
            headers = {"CF-Connecting-IP": ip, "X-Forwarded-For": forwarded}
            return c.post("/api/ai/chat", json={"message": "hello"}, headers=headers).status_code

        assert [ask("1.1.1.1", "5.5.5.5"), ask("1.1.1.1", "6.6.6.6"), ask("2.2.2.2", "5.5.5.5")] == [200, 429, 200]


def test_cors_allows_only_configured_origins(tmp_path):
    with TestClient(create_app(make_settings(tmp_path, cors_origins="https://site.example"))) as c:
        good = c.get("/health", headers={"Origin": "https://site.example"})
        bad = c.get("/health", headers={"Origin": "https://evil.example"})
    assert good.headers["access-control-allow-origin"] == "https://site.example"
    assert "access-control-allow-origin" not in bad.headers


def test_production_hides_docs(tmp_path):
    with TestClient(create_app(make_settings(tmp_path, environment="production"))) as c:
        assert c.get("/docs").status_code == 404 and c.get("/openapi.json").status_code == 404
