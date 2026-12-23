"""Gemini through the official google-genai SDK, with a timeout and fallback models."""

import asyncio
import logging

from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.core.config import Settings
from app.db.models import EMBEDDING_DIMENSIONS
from app.llm.base import LLMError, ToolCall

log = logging.getLogger("bitfolio.gemini")


def _client(settings: Settings) -> genai.Client:
    if not settings.gemini_api_key:
        raise LLMError("GEMINI_API_KEY is not set")
    return genai.Client(
        api_key=settings.gemini_api_key.get_secret_value(),
        http_options=types.HttpOptions(timeout=int(settings.gemini_timeout_seconds * 1000)),
    )


class GeminiLLM:
    def __init__(self, settings: Settings, client: genai.Client | None = None) -> None:
        self._client = client or _client(settings)
        fallbacks = [x.strip() for x in settings.gemini_fallback_models.split(",") if x.strip()]
        self.models = list(dict.fromkeys([settings.gemini_model, *fallbacks]))
        self._seconds = settings.gemini_call_seconds

    async def _generate(self, system: str, prompt: str, **config) -> tuple[types.GenerateContentResponse, int]:
        last = "no model configured"
        for model in self.models:
            try:
                async with asyncio.timeout(self._seconds):
                    response = await self._client.aio.models.generate_content(
                        model=model,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            system_instruction=system,
                            max_output_tokens=2048,
                            thinking_config=types.ThinkingConfig(
                                thinking_level="minimal" if "lite" in model else "low"
                            ),
                            **config,
                        ),
                    )
                usage = response.usage_metadata
                return response, (usage.total_token_count or 0) if usage else 0
            except errors.APIError as exc:
                last = f"{model}: HTTP {exc.code}"
                log.warning("gemini call failed", extra={"model": model, "status": exc.code})
                if exc.code in (401, 403):
                    break  # the key is the problem, so other models would fail too
            except Exception as exc:  # network errors and timeouts
                last = f"{model}: {type(exc).__name__}"
                log.warning("gemini call failed", extra={"model": model, "reason": type(exc).__name__})
        raise LLMError(last)

    async def text(self, system: str, prompt: str) -> tuple[str, int]:
        response, tokens = await self._generate(system, prompt)
        if not (response.text or "").strip():
            raise LLMError("empty response")
        return response.text.strip(), tokens

    async def structured(self, system: str, prompt: str, schema: type[BaseModel]) -> tuple[BaseModel, int]:
        response, tokens = await self._generate(
            system,
            prompt,
            response_mime_type="application/json",
            response_json_schema=schema.model_json_schema(),
        )
        try:
            return schema.model_validate_json(response.text or ""), tokens
        except ValidationError as exc:
            raise LLMError("response did not match the schema") from exc

    async def tool_calls(self, system: str, prompt: str, tools: list[dict]) -> tuple[list[ToolCall], int]:
        declarations = [
            types.FunctionDeclaration(
                name=t["name"], description=t["description"], parameters_json_schema=t["parameters"]
            )
            for t in tools
        ]
        response, tokens = await self._generate(
            system,
            prompt,
            tools=[types.Tool(function_declarations=declarations)],
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        )
        return [ToolCall(c.name or "", dict(c.args or {})) for c in response.function_calls or []], tokens


class GeminiEmbedder:
    def __init__(self, settings: Settings, client: genai.Client | None = None) -> None:
        self._client = client or _client(settings)
        self.model = settings.embedding_model

    def embed(self, text: str, *, is_query: bool) -> list[float]:
        # One text per request: gemini-embedding-2 may merge several inputs into one vector.
        content = f"task: question answering | query: {text}" if is_query else text
        result = self._client.models.embed_content(
            model=self.model,
            contents=content,
            config=types.EmbedContentConfig(output_dimensionality=EMBEDDING_DIMENSIONS),
        )
        if not result.embeddings or not result.embeddings[0].values:
            raise LLMError("no embedding returned")
        return list(result.embeddings[0].values)
