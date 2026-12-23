"""Runs the graph for one question: conversation memory, limits, streaming events and the trace."""

import asyncio
import hashlib
import logging
import re
import time
import uuid
from collections.abc import AsyncIterator
from datetime import timedelta

from sqlalchemy import delete, select

from app.agents.graph import Deps, build_graph
from app.agents.routing import FOLLOW_UP, find_projects
from app.agents.state import AGENT_LABELS, AgentState, RoutePlan, Turn
from app.agents.tools import Toolbox
from app.core.config import Settings
from app.db.models import AgentRunRow, AnswerCacheRow, ChatMessageRow, ChatSessionRow, InterviewSessionRow, now
from app.db.session import SessionFactory
from app.knowledge.retriever import Retriever
from app.llm.base import LLM, Budget, DailyBudget, MeteredLLM
from app.portfolio.loader import content_hash
from app.portfolio.schema import Portfolio

log = logging.getLogger("bitfolio.assistant")
HISTORY_TURNS = 8
ANSWER_VERSION = 2  # raise this when prompts or checks change, so older stored answers are not reused
CACHED_FIELDS = ("answer", "sources", "agents", "mode", "partial", "interview", "followUps")
# The suggestions shown on the site. They are answered ahead of time, so a visitor's first click is instant.
COMMON_QUESTIONS = [
    "Explain the architecture of Morning Pulse AI",
    "Which project demonstrates his agentic AI skills?",
    "Compare his backend and frontend experience",
    "Summarise his technical achievements",
]


def follow_ups(plan: RoutePlan, pf: Portfolio) -> list[str]:
    if plan.projects and (p := pf.project(plan.projects[0])):
        if not p.architecture:
            return ["Which projects have a full write-up?", "What are his strongest skills?"]
        return [
            f"How does data flow through {p.name}?",
            f"What was hard about {p.name}?",
            f"What was his role in {p.name}?",
        ]
    return {
        "profile": ["Which projects show his AI work?", "What are his backend skills?"],
        "skills": ["Which projects use FastAPI?", "Compare his backend and frontend skills"],
        "achievement": ["Which projects has he built?", "Summarise his background"],
        "resume": ["Which projects show his backend work?", "What has he won?"],
        "interview": ["Give me a Python interview question", "Which projects use React?"],
    }.get(
        plan.intent,
        ["Explain the architecture of Morning Pulse AI", "What are his backend skills?", "Summarise his achievements"],
    )


RECALLED = {
    "agent": "supervisor",
    "action": "recall",
    "detail": "this question was answered and checked before",
    "status": "ok",
    "ms": 0,
}


def _pieces(text: str) -> list[str]:
    return re.findall(r"\S+\s*|\s+", text)


class Assistant:
    def __init__(
        self, settings: Settings, pf: Portfolio, retriever: Retriever, sessions: SessionFactory, llm: LLM | None
    ) -> None:
        self.settings, self.pf, self.sessions, self.llm = settings, pf, sessions, llm
        self.toolbox = Toolbox(pf, retriever)
        self.graph = build_graph()
        self.content_hash = content_hash(pf)
        self.daily = DailyBudget(settings.max_tokens_per_day, lambda: now().date())

    def metered(self, deadline: float | None = None) -> MeteredLLM | None:
        if not self.llm or self.daily.exhausted():
            return None
        s = self.settings
        budget = Budget(s.max_llm_calls_per_request, s.max_tokens_per_request, self.daily)
        return MeteredLLM(self.llm, budget, deadline or s.model_deadline_seconds)

    # --- answers given before ------------------------------------------------------------------

    def _cache_key(self, question: str) -> str | None:
        """None for questions that lean on the conversation, such as "what was hard about it?"."""
        if FOLLOW_UP.search(question) and not find_projects(question, self.pf):
            return None
        words = " ".join(re.findall(r"[\w+#]+", question.lower()))
        return hashlib.sha256(f"{ANSWER_VERSION}|{self.content_hash}|{words}".encode()).hexdigest() if words else None

    def _recall(self, key: str | None) -> dict | None:
        if not key:
            return None
        try:
            with self.sessions() as db:
                row = db.get(AnswerCacheRow, key)
                return row.result if row else None
        except Exception:
            log.exception("answer cache unavailable")
            return None

    def _remember(self, key: str | None, result: dict) -> None:
        if not key or result["mode"] != "model" or result["partial"]:
            return
        with self.sessions() as db:
            db.merge(
                AnswerCacheRow(key=key, content_hash=self.content_hash, result={k: result[k] for k in CACHED_FIELDS})
            )
            db.commit()

    async def prepare_common_answers(self) -> int:
        """Runs in the background after start-up. Skips questions that already have an answer."""
        written = 0
        for question in COMMON_QUESTIONS:
            key = self._cache_key(question)
            llm = self.metered(deadline=30)
            if not llm or await asyncio.to_thread(self._recall, key):
                continue
            state: AgentState = {}
            async for mode, data in self._run_graph(question, [], llm):
                if mode == "values":
                    state = data
            result = self._result(state, "", "", 0)
            await asyncio.to_thread(self._remember, key, result)
            written += result["mode"] == "model"
        return written

    # --- memory (synchronous database work, called through a thread) ---------------------------

    def _open_session(self, session_id: str | None) -> tuple[str, list[Turn]]:
        with self.sessions() as db:
            session = db.get(ChatSessionRow, session_id) if session_id else None
            if not session:
                session = ChatSessionRow()
                db.add(session)
                db.commit()
                return session.id, []
            rows = db.scalars(
                select(ChatMessageRow)
                .where(ChatMessageRow.session_id == session.id)
                .order_by(ChatMessageRow.id.desc())
                .limit(HISTORY_TURNS)
            ).all()
            return session.id, [Turn(role=r.role, content=r.content) for r in reversed(rows)]

    def _save(self, session_id: str, question: str, result: dict, run: AgentRunRow | None) -> None:
        with self.sessions() as db:
            if session := db.get(ChatSessionRow, session_id):
                session.updated_at = now()
                db.add(ChatMessageRow(session_id=session_id, role="user", content=question, meta={}))
                db.flush()
                meta = {k: result[k] for k in ("sources", "mode", "followUps", "interview")}
                db.add(ChatMessageRow(session_id=session_id, role="assistant", content=result["answer"], meta=meta))
            if run:
                db.add(run)
            db.commit()

    def purge_old(self) -> None:
        limit = now() - timedelta(days=self.settings.session_retention_days)
        with self.sessions() as db:
            for table, column in (
                (ChatSessionRow, ChatSessionRow.updated_at),
                (InterviewSessionRow, InterviewSessionRow.updated_at),
                (AgentRunRow, AgentRunRow.created_at),
            ):
                db.execute(delete(table).where(column < limit))
            db.execute(delete(AnswerCacheRow).where(AnswerCacheRow.content_hash != self.content_hash))
            db.commit()

    # --- one request ----------------------------------------------------------------------------

    async def _run_graph(self, question: str, history: list[Turn], llm: MeteredLLM | None):
        s = self.settings
        deps = Deps(self.pf, self.toolbox, llm, s.max_agents_per_request, s.max_tool_calls_per_agent)
        start: AgentState = {"question": question, "history": history}
        async for mode, data in self.graph.astream(
            start, {"recursion_limit": 20}, context=deps, stream_mode=["custom", "values"]
        ):
            yield mode, data

    async def ask(self, question: str, session_id: str | None) -> AsyncIterator[tuple[str, dict]]:
        """Yields ("session" | "step" | "token" | "final", payload)."""
        started, trace_id = time.perf_counter(), str(uuid.uuid4())
        memory = True
        try:
            session_id, history = await asyncio.to_thread(self._open_session, session_id)
        except Exception:
            log.exception("conversation storage unavailable, answering without memory")
            session_id, history, memory = "", [], False
        yield "session", {"sessionId": session_id, "traceId": trace_id}

        key = self._cache_key(question)
        if known := await asyncio.to_thread(self._recall, key):
            yield "step", self._public_step(RECALLED)
            latency = round((time.perf_counter() - started) * 1000)
            result = {**known, "sessionId": session_id, "traceId": trace_id, "latencyMs": latency}
            for piece in _pieces(result["answer"]):
                yield "token", {"text": piece}
            log.info("assistant answered", extra={"trace_id": trace_id, "mode": "recalled", "latency_ms": latency})
            if memory:
                await self._store(self._save, session_id, question, result, None)
            yield "final", result
            return

        llm, state = self.metered(), {}
        try:
            async with asyncio.timeout(self.settings.request_timeout_seconds):
                async for mode, data in self._run_graph(question, history, llm):
                    if mode == "custom":
                        yield "step", self._public_step(data)
                    else:
                        state = data
            if "verification" not in state:
                raise RuntimeError("graph ended early")
        except Exception as exc:  # timeout or an unexpected bug: answer from passages, with no model
            log.exception("graph failed, retrying without the model", extra={"trace_id": trace_id})
            yield (
                "step",
                self._public_step(
                    {
                        "agent": "supervisor",
                        "action": "recover",
                        "status": "failed",
                        "detail": type(exc).__name__,
                        "ms": 0,
                    }
                ),
            )
            async for mode, data in self._run_graph(question, history, None):
                if mode == "values":
                    state = data

        result = self._result(state, trace_id, session_id, round((time.perf_counter() - started) * 1000))
        # Text is released only after verification, then sent in pieces so it reads as it arrives.
        for piece in _pieces(result["answer"]):
            yield "token", {"text": piece}
        budget = llm.budget if llm else None
        run = AgentRunRow(
            trace_id=trace_id,
            intent=state["plan"].intent,
            agents=state.get("completed", []),
            mode=result["mode"],
            verified=state["verification"].passed,
            latency_ms=result["latencyMs"],
            llm_calls=budget.calls if budget else 0,
            tokens=budget.tokens if budget else 0,
            steps=[s.model_dump() for s in state.get("steps", [])],
        )
        log.info(
            "assistant answered",
            extra={
                "trace_id": trace_id,
                "intent": run.intent,
                "agents": run.agents,
                "mode": run.mode,
                "latency_ms": run.latency_ms,
                "llm_calls": run.llm_calls,
                "tokens": run.tokens,
                "failed_agents": len(state.get("errors", [])),
            },
        )
        if memory:
            await self._store(self._save, session_id, question, result, run)
            await self._store(self._remember, key, result)
        yield "final", result

    @staticmethod
    async def _store(write, *args) -> None:
        """A failed write is logged, never shown: the visitor already has the answer."""
        try:
            await asyncio.to_thread(write, *args)
        except Exception:
            log.exception("could not store the answer")

    @staticmethod
    def _public_step(step: dict) -> dict:
        return {**step, "label": AGENT_LABELS.get(step["agent"], step["agent"])}

    def _result(self, state: AgentState, trace_id: str, session_id: str, latency: int) -> dict:
        answer, evidence = state["answer"], state.get("cited", [])
        numbers = sorted({int(n) for n in re.findall(r"\[(\d+)\]", answer) if 0 < int(n) <= len(evidence)})
        return {
            "sessionId": session_id,
            "traceId": trace_id,
            "answer": answer,
            "sources": [
                {"n": n, "title": evidence[n - 1].title, "url": evidence[n - 1].url, "source": evidence[n - 1].source}
                for n in numbers
            ],
            "agents": [AGENT_LABELS[a] for a in state.get("completed", [])],
            "mode": "model" if state.get("model_answer") else "verified-text",
            "partial": bool(state.get("errors")),
            "interview": state.get("interview"),
            "followUps": follow_ups(state["plan"], self.pf),
            "latencyMs": latency,
        }
