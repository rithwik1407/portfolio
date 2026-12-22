import asyncio

import pytest

from app.agents.state import RoutePlan
from app.agents.tools import Toolbox, ToolError
from app.db.models import AgentRunRow
from app.llm.base import LLMError
from tests.conftest import FakeLLM, call, collect


def used(steps):
    return {s["agent"] for s in steps} - {"supervisor", "composer", "verifier"}


# --- without a model ----------------------------------------------------------------------------


async def test_answers_from_verified_text_without_a_model(make_assistant):
    final, steps, _ = await collect(make_assistant(), "Explain Morning Pulse AI and what technologies were used.")
    assert used(steps) == {"project"}
    assert "Gemini API" in final["answer"] and final["mode"] == "verified-text"
    assert final["sources"][0]["url"] == "/projects/morning-pulse-ai"


async def test_two_agents_run_for_a_combined_question(make_assistant):
    final, steps, _ = await collect(make_assistant(), "Tell me about his achievements and his education")
    assert used(steps) == {"achievement", "profile"}
    assert "Krithothon" in final["answer"] and "CSE-AIML" in final["answer"]


async def test_missing_information_is_admitted(make_assistant):
    final, _, _ = await collect(make_assistant(), "What technologies does Blank Demo use?")
    assert "has not been added" in final["answer"]
    final, _, _ = await collect(make_assistant(), "Has he worked at Google?")
    assert "No past jobs or internships are listed" in final["answer"]


async def test_job_volunteering_and_certificate_questions_stay_apart(make_assistant):
    job, _, _ = await collect(make_assistant(), "Has he worked at Google?")
    club, _, _ = await collect(make_assistant(), "Any volunteer work?")
    course, _, _ = await collect(make_assistant(), "What certifications does he have?")
    assert "No past jobs or internships" in job["answer"] and "Krithomedh" not in job["answer"]
    assert "Krithomedh" in club["answer"] and "No past jobs" not in club["answer"]
    assert "Coursera" in course["answer"] and "Krithothon" not in course["answer"]


async def test_placement_is_not_presented_as_a_past_job(make_assistant):
    for question in ("Where is he placed?", "What is his current job?", "Tell me about BMS"):
        final, _, _ = await collect(make_assistant(), question)
        assert "has been placed at Bristol Myers Squibb" in final["answer"], question
        assert "No past jobs" in final["answer"]


async def test_unlisted_technology_is_denied(make_assistant):
    final, _, _ = await collect(make_assistant(), "Does he know Rust?")
    assert "Rust is not listed" in final["answer"]


async def test_out_of_scope_and_greeting_use_no_agents(make_assistant):
    for question in ("What is the capital of France?", "hello"):
        final, steps, _ = await collect(make_assistant(), question)
        assert used(steps) == set() and final["sources"] == []


async def test_conversation_memory(make_assistant):
    assistant = make_assistant()
    first, _, _ = await collect(assistant, "Tell me about NeuroFS")
    second, _, _ = await collect(assistant, "What was hard about it?", first["sessionId"])
    assert second["sessionId"] == first["sessionId"]
    assert "challenges in NeuroFS" in second["answer"]


async def test_interview_request_offers_a_question(make_assistant):
    final, steps, _ = await collect(make_assistant(), "Ask him a Java interview question.")
    assert used(steps) == {"interview"} and final["interview"]["topicId"] == "java"


# --- with a model -------------------------------------------------------------------------------


async def test_model_answer_is_checked_and_cited(make_assistant):
    llm = FakeLLM(
        tool_calls=[[call("get_project", slug="squadsync", facets=["overview"])]],
        texts=["SquadSync sends the room ID and password to the selected players [1]."],
    )
    final, _, _ = await collect(make_assistant(llm), "Explain SquadSync")
    assert final["mode"] == "model" and [s["n"] for s in final["sources"]] == [1]
    assert not [p for p in llm.prompts if p[0] == "structured"], "clear questions must not cost a routing call"


async def test_invented_claim_is_rewritten_once(make_assistant):
    llm = FakeLLM(
        tool_calls=[[call("get_project", slug="squadsync", facets=["overview"])]],
        texts=["He built SquadSync while working at Google [1].", "SquadSync alerts the selected players [1]."],
    )
    final, _, _ = await collect(make_assistant(llm), "Explain SquadSync")
    assert final["answer"].startswith("SquadSync alerts") and "Google" in llm.prompts[-1][1]


async def test_repeated_invention_is_replaced_with_verified_text(make_assistant):
    llm = FakeLLM(
        tool_calls=[[call("get_project", slug="squadsync", facets=["overview"])]],
        texts=["He built it at Google [1].", "He built it at Microsoft [1]."],
    )
    final, _, events = await collect(make_assistant(llm), "Explain SquadSync")
    streamed = "".join(d["text"] for n, d in events if n == "token")
    assert final["mode"] == "verified-text"
    assert "Google" not in streamed and "Microsoft" not in streamed


async def test_model_routes_only_unclear_questions(make_assistant):
    llm = FakeLLM(
        structured=[RoutePlan(intent="skills", agents=["skills"])],
        tool_calls=[[call("get_skills", categories=["ai-ml"])]],
        texts=["He lists PyTorch [1]."],
    )
    final, steps, _ = await collect(make_assistant(llm), "Is he comfortable with neural nets?")
    assert used(steps) == {"skills"} and "PyTorch" in final["answer"]


async def test_model_can_hand_off(make_assistant):
    llm = FakeLLM(
        tool_calls=[[call("hand_off", agent="achievement")], [call("get_achievements")]],
        texts=["He won Krithothon 4.0 [1]."],
    )
    final, steps, _ = await collect(make_assistant(llm), "Give me a summary of his resume")
    assert used(steps) == {"resume", "achievement"} and "Krithothon" in final["answer"]


# --- failures -----------------------------------------------------------------------------------


async def test_model_outage_falls_back(make_assistant):
    down = LLMError("503")
    final, _, _ = await collect(make_assistant(FakeLLM(tool_calls=[down], texts=[down])), "Explain Morning Pulse AI")
    assert final["mode"] == "verified-text" and "brief" in final["answer"]


async def test_one_failing_agent_does_not_stop_the_other(make_assistant, monkeypatch):
    assistant = make_assistant()
    real = assistant.toolbox.call

    def flaky(name, arguments, allowed):
        if name == "get_achievements":
            raise RuntimeError("database gone")
        return real(name, arguments, allowed)

    monkeypatch.setattr(assistant.toolbox, "call", flaky)
    final, steps, _ = await collect(assistant, "Tell me about his achievements and his education")
    assert final["partial"] and "CSE-AIML" in final["answer"]
    assert any(s["status"] == "failed" and s["agent"] == "achievement" for s in steps)


async def test_timeout_recovers_with_verified_text(make_assistant):
    class Slow(FakeLLM):
        async def tool_calls(self, *_):
            await asyncio.sleep(5)

    final, _, _ = await collect(make_assistant(Slow(), request_timeout_seconds=0.2), "Explain NeuroFS")
    assert final["mode"] == "verified-text" and "NeuroFS" in final["answer"]


async def test_call_limit_is_enforced(make_assistant):
    llm = FakeLLM(tool_calls=[[call("get_project", slug="squadsync", facets=["overview"])]], texts=["never used"])
    final, _, _ = await collect(make_assistant(llm, max_llm_calls_per_request=1), "Explain SquadSync")
    assert len(llm.prompts) == 1 and final["mode"] == "verified-text"


async def test_daily_token_limit_switches_the_model_off(make_assistant):
    llm = FakeLLM(
        tool_calls=[[call("get_project", slug="squadsync", facets=["overview"])]],
        texts=["SquadSync alerts the selected players [1]."],
    )
    assistant = make_assistant(llm, max_tokens_per_day=150)
    await collect(assistant, "Explain SquadSync")
    before = len(llm.prompts)
    final, _, _ = await collect(assistant, "Explain NeuroFS")
    assert len(llm.prompts) == before and final["mode"] == "verified-text"


async def test_storage_failure_still_answers(make_assistant, monkeypatch):
    assistant = make_assistant()
    monkeypatch.setattr(assistant, "_open_session", lambda _: (_ for _ in ()).throw(RuntimeError("db down")))
    final, _, _ = await collect(assistant, "Explain SquadSync")
    assert "SquadSync" in final["answer"] and final["sessionId"] == ""


async def test_trace_is_stored(make_assistant):
    assistant = make_assistant()
    final, _, _ = await collect(assistant, "Explain SquadSync")
    with assistant.sessions() as db:
        run = db.query(AgentRunRow).filter_by(trace_id=final["traceId"]).one()
    assert run.agents == ["project"] and run.verified and run.steps


# --- tools --------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("name", "arguments"),
    [
        ("get_project", {"slug": "nope", "facets": ["overview"]}),
        ("get_project", {"slug": "squadsync", "facets": ["salary"]}),
        ("get_achievements", {}),
    ],
)
def test_tools_reject_bad_or_forbidden_calls(name, arguments, pf, retriever):
    with pytest.raises(ToolError):
        Toolbox(pf, retriever).call(name, arguments, ["get_project"])
