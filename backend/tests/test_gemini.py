"""The Gemini adapter against a stub client. No live call is made here."""

from types import SimpleNamespace

import pytest
from google.genai import errors
from pydantic import BaseModel

from app.core.config import Settings
from app.llm.base import LLMError
from app.llm.gemini import GeminiLLM


class Out(BaseModel):
    ok: bool


def make(*outcomes):
    calls, script = [], list(outcomes)

    async def generate_content(**kwargs):
        calls.append(kwargs)
        value = script.pop(0)
        if isinstance(value, Exception):
            raise value
        return value

    client = SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate_content)))
    settings = Settings(_env_file=None, gemini_model="a", gemini_fallback_models="b")
    return GeminiLLM(settings, client), calls


def reply(text="", calls=None):
    return SimpleNamespace(text=text, function_calls=calls, usage_metadata=SimpleNamespace(total_token_count=7))


def api_error(code):
    return errors.APIError(code, {"error": {"message": "x", "status": "X"}})


async def test_falls_back_to_the_next_model():
    llm, calls = make(api_error(429), reply("hello"))
    assert await llm.text("s", "p") == ("hello", 7)
    assert [c["model"] for c in calls] == ["a", "b"]


async def test_bad_key_stops_at_once():
    llm, calls = make(api_error(403))
    with pytest.raises(LLMError):
        await llm.text("s", "p")
    assert len(calls) == 1


async def test_structured_output_is_validated():
    llm, _ = make(reply('{"ok": true}'), reply("nonsense"))
    assert (await llm.structured("s", "p", Out))[0].ok
    with pytest.raises(LLMError):
        await llm.structured("s", "p", Out)


async def test_tool_calls_are_returned():
    llm, calls = make(reply(calls=[SimpleNamespace(name="get_profile", args={"section": "contact"})]))
    result, _ = await llm.tool_calls(
        "s", "p", [{"name": "get_profile", "description": "d", "parameters": {"type": "object"}}]
    )
    assert result[0].name == "get_profile" and result[0].arguments == {"section": "contact"}
    assert calls[0]["config"].automatic_function_calling.disable is True


def test_key_is_never_printed():
    assert "secret-value" not in repr(Settings(_env_file=None, gemini_api_key="secret-value"))
