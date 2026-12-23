"""The only surface agents see. Swap providers by implementing LLM."""

import asyncio
import time
from dataclasses import dataclass, field
from typing import Any, Protocol

from pydantic import BaseModel


class LLMError(Exception):
    """The provider failed. Callers fall back to grounded answers without a model."""


class BudgetExceeded(LLMError):
    """This request or this day has used its allowance."""


@dataclass
class ToolCall:
    name: str
    arguments: dict[str, Any] = field(default_factory=dict)


class LLM(Protocol):
    async def text(self, system: str, prompt: str) -> tuple[str, int]: ...

    async def structured(self, system: str, prompt: str, schema: type[BaseModel]) -> tuple[BaseModel, int]: ...

    async def tool_calls(self, system: str, prompt: str, tools: list[dict]) -> tuple[list[ToolCall], int]: ...


class Budget:
    """Counts calls and tokens for one request and one day."""

    def __init__(self, max_calls: int, max_tokens: int, daily: "DailyBudget") -> None:
        self.max_calls, self.max_tokens, self.daily = max_calls, max_tokens, daily
        self.calls = self.tokens = 0

    def reserve(self) -> None:
        """Count the call before it is awaited, so agents running in parallel can't overshoot."""
        if self.calls >= self.max_calls or self.tokens >= self.max_tokens or self.daily.exhausted():
            raise BudgetExceeded("model allowance used up")
        self.calls += 1

    def spend(self, tokens: int) -> None:
        self.tokens += tokens
        self.daily.add(tokens)


class DailyBudget:
    def __init__(self, limit: int, today) -> None:
        self._limit, self._today = limit, today
        self._day, self._used = today(), 0

    def _roll(self) -> None:
        if self._today() != self._day:
            self._day, self._used = self._today(), 0

    def exhausted(self) -> bool:
        self._roll()
        return self._used >= self._limit

    def add(self, tokens: int) -> None:
        self._roll()
        self._used += tokens


class MeteredLLM:
    """Wraps a provider so every call passes through the budget and the deadline."""

    def __init__(self, llm: LLM, budget: Budget, deadline_seconds: float | None = None) -> None:
        self._llm, self.budget = llm, budget
        self._deadline = time.monotonic() + deadline_seconds if deadline_seconds else None

    async def _run(self, method: str, *args):
        left = self._deadline - time.monotonic() if self._deadline else None
        if left is not None and left < 0.5:
            raise LLMError("out of time")
        self.budget.reserve()
        try:
            async with asyncio.timeout(left):
                result, tokens = await getattr(self._llm, method)(*args)
        except TimeoutError as exc:
            raise LLMError("out of time") from exc
        self.budget.spend(tokens)
        return result

    async def text(self, system: str, prompt: str) -> str:
        return await self._run("text", system, prompt)

    async def structured(self, system: str, prompt: str, schema: type[BaseModel]) -> Any:
        return await self._run("structured", system, prompt, schema)

    async def tool_calls(self, system: str, prompt: str, tools: list[dict]) -> list[ToolCall]:
        return await self._run("tool_calls", system, prompt, tools)
