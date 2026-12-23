"""The LangGraph workflow.

    START -> supervisor -> [specialists, in parallel] -> coordinator -> compose -> verify -> END
                                    ^                        |             ^          |
                                    +------- handoff --------+             +- rewrite-+

Only agents in the plan run. A specialist that finds nothing hands over to the agent that owns the best match.
Any specialist can fail without stopping the others.
"""

import asyncio
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from langgraph.graph import END, START, StateGraph
from langgraph.runtime import Runtime

from app.agents import prompts
from app.agents.routing import OWNER_OF, other_names, resolve_projects, route_by_rules
from app.agents.specialists import SPECIALISTS, Specialist
from app.agents.state import AgentName, AgentState, Evidence, Handoff, RoutePlan, Step, Verification
from app.agents.tools import Toolbox, ToolError
from app.agents.verifier import denies_everything, verify
from app.interview.service import pick_for_chat
from app.knowledge.chunks import Chunk
from app.llm.base import LLMError, MeteredLLM, ToolCall
from app.portfolio.schema import Portfolio

log = logging.getLogger("bitfolio.agents")
HANDOFF_TOOL = {
    "name": "hand_off",
    "description": "Pass the question to another agent when it is outside your responsibility.",
    "parameters": {
        "type": "object",
        "required": ["agent"],
        "properties": {"agent": {"type": "string", "enum": ["profile", "project", "skills", "achievement", "resume"]}},
    },
}
MAX_VERBATIM_PASSAGES = 6


@dataclass
class Deps:
    portfolio: Portfolio
    toolbox: Toolbox
    llm: MeteredLLM | None = None
    max_agents: int = 4
    max_tool_calls: int = 4


def _emit(
    runtime: Runtime[Deps], agent: str, action: str, detail: str = "", status="ok", since: float | None = None
) -> Step:
    ms = round((time.perf_counter() - since) * 1000) if since else 0
    step = Step(agent=agent, action=action, detail=detail, status=status, ms=ms)
    runtime.stream_writer(step.model_dump())
    return step


# --- supervisor ----------------------------------------------------------------------------------


async def supervisor(state: AgentState, runtime: Runtime[Deps]) -> dict:
    t0, d = time.perf_counter(), runtime.context
    question, history = state["question"], state.get("history", [])
    plan, sure = route_by_rules(question, history, d.portfolio, d.toolbox.retriever)
    plan.confident = sure
    how = "rules"
    if not sure and d.llm:
        try:
            system = prompts.SUPERVISOR.format(
                name=d.portfolio.profile.name,
                first=d.portfolio.profile.name.split()[-1],
                slugs=", ".join(p.slug for p in d.portfolio.projects),
            )
            chosen: RoutePlan = await d.llm.structured(
                system, prompts.conversation(history) + prompts.question_block(question), RoutePlan
            )
            known = [s for s in chosen.projects if d.portfolio.project(s)]
            plan = chosen.model_copy(
                update={
                    "confident": False,
                    "agents": list(dict.fromkeys(chosen.agents))[:3],
                    "projects": known or resolve_projects(question, history, d.portfolio),
                }
            )
            how = "model"
        except LLMError:
            pass  # the rule-based plan stands
    names = ", ".join(plan.agents) or "no agent needed"
    return {
        "plan": plan,
        "queue": list(plan.agents),
        "attempts": 0,
        "steps": [_emit(runtime, "supervisor", "route", f"{plan.intent}: {names} (by {how})", since=t0)],
    }


def dispatch(state: AgentState) -> list[str]:
    return list(state["queue"]) or ["compose"]


# --- specialists -----------------------------------------------------------------------------------


async def _choose_calls(s: Specialist, state: AgentState, d: Deps) -> tuple[list[ToolCall], AgentName | None]:
    question, projects = state["question"], state["plan"].projects
    if d.llm and not state["plan"].confident:
        try:
            hint = f"\nProjects in question: {', '.join(projects)}" if projects else ""
            calls = await d.llm.tool_calls(
                prompts.tool_prompt(s.name, s.responsibility, d.portfolio),
                prompts.conversation(state.get("history", [])) + prompts.question_block(question) + hint,
                [*d.toolbox.declarations(s.tools), HANDOFF_TOOL],
            )
            target = next((c.arguments.get("agent") for c in calls if c.name == "hand_off"), None)
            calls = [c for c in calls if c.name != "hand_off"]
            if target in SPECIALISTS and target != s.name:
                return calls, target
            if calls:
                return calls, None
        except LLMError:
            pass
    return s.plan(question, projects, d.portfolio), None


def make_specialist(s: Specialist) -> Callable[[AgentState, Runtime[Deps]], Awaitable[dict]]:
    async def run(state: AgentState, runtime: Runtime[Deps]) -> dict:
        t0, d = time.perf_counter(), runtime.context
        steps, errors, handoffs = [], [], []
        found: dict[str, Chunk] = {}
        try:
            calls, target = await _choose_calls(s, state, d)
            for call in calls[: d.max_tool_calls]:
                t1 = time.perf_counter()
                try:
                    chunks = await asyncio.to_thread(d.toolbox.call, call.name, call.arguments, s.tools)
                    found |= {c.id: c for c in chunks}
                    steps.append(_emit(runtime, s.name, call.name, f"{len(chunks)} passages", since=t1))
                except ToolError as exc:
                    errors.append(f"{s.name}: {exc}")
                    steps.append(_emit(runtime, s.name, call.name, str(exc), "failed", t1))
            if not target and not found:
                hits = d.toolbox.retriever.search(state["question"], limit=1)
                owner = OWNER_OF[hits[0].kind] if hits else None
                target = owner if owner != s.name else None
            if target:
                handoffs.append(Handoff(from_agent=s.name, to_agent=target, reason="outside this agent's facts"))
                steps.append(_emit(runtime, s.name, "hand off", f"to {target}", since=t0))
        except Exception as exc:
            log.exception("agent failed", extra={"agent": s.name})
            errors.append(f"{s.name}: {type(exc).__name__}")
            steps.append(_emit(runtime, s.name, "run", "unavailable", "failed", t0))
        evidence = [
            Evidence(id=c.id, agent=s.name, title=c.title, text=c.text, source=c.source, url=c.url, missing=c.missing)
            for c in found.values()
        ]
        return {"completed": [s.name], "evidence": evidence, "errors": errors, "handoffs": handoffs, "steps": steps}

    run.__name__ = f"{s.name}_agent"
    return run


async def interview_agent(state: AgentState, runtime: Runtime[Deps]) -> dict:
    t0 = time.perf_counter()
    topic, question = pick_for_chat(runtime.context.portfolio, state["question"], len(state.get("history", [])))
    answer = (
        f"Here's a {question.level} {topic.name} practice question:\n\n**{question.question}**\n\n"
        "Open the interview simulator to answer it and get feedback on the points you covered."
    )
    return {
        "completed": ["interview"],
        "answer": answer,
        "model_answer": False,
        "interview": {"topicId": topic.id, "questionId": question.id},
        "steps": [_emit(runtime, "interview", "choose question", topic.name, since=t0)],
    }


# --- coordination ----------------------------------------------------------------------------------


async def coordinator(state: AgentState, runtime: Runtime[Deps]) -> dict:
    done = set(state["completed"])
    wanted = list(dict.fromkeys(h.to_agent for h in state.get("handoffs", []) if h.to_agent not in done))
    room = max(0, runtime.context.max_agents - len(done))
    return {"queue": wanted[:room]}


def _merged_evidence(state: AgentState) -> list[Evidence]:
    unique = {e.id: e for e in state.get("evidence", [])}
    # Known facts first, then alternate between agents so a long answer can't crowd out a short one.
    turn: dict[str, int] = {}
    order: dict[str, tuple[bool, int]] = {}
    for e in unique.values():
        turn[e.agent] = turn.get(e.agent, -1) + 1
        order[e.id] = (e.missing, turn[e.agent])
    return sorted(unique.values(), key=lambda e: order[e.id])


def _verbatim(evidence: list[Evidence]) -> str:
    return "\n\n".join(f"{e.text} [{i}]" for i, e in enumerate(evidence[:MAX_VERBATIM_PASSAGES], 1))


def _no_evidence_answer(state: AgentState, name: str) -> str:
    first = name.split()[-1]
    if state["plan"].intent == "greeting":
        return (
            f"Hello! I can tell you about {first}'s projects, skills, background and achievements, "
            "or give you a practice interview question. What would you like to know?"
        )
    if state.get("errors"):
        return "I couldn't reach that part of the portfolio just now. Try again, or browse the project pages."
    return (
        f"I can only answer from {first}'s verified portfolio, and I found nothing on that. "
        "You can ask about projects, architecture, skills, achievements or background."
    )


async def compose(state: AgentState, runtime: Runtime[Deps]) -> dict:
    t0, d = time.perf_counter(), runtime.context
    if state["plan"].intent == "interview" and state.get("answer"):
        return {}
    evidence = _merged_evidence(state)
    if not evidence:
        return {"answer": _no_evidence_answer(state, d.portfolio.profile.name), "cited": [], "model_answer": False}
    if d.llm:
        system = prompts.GROUNDING.format(name=d.portfolio.profile.name, first=d.portfolio.profile.name.split()[-1])
        prompt = (
            prompts.conversation(state.get("history", []))
            + prompts.passages(evidence)
            + "\n"
            + prompts.names_note(state["question"], d.portfolio)
            + prompts.question_block(state["question"])
        )
        if state.get("verification"):
            prompt += (
                "\nYour previous answer failed a fact check: "
                + "; ".join(state["verification"].issues)
                + ". Write it again using only the passages."
            )
        try:
            answer = await d.llm.text(system, prompt)
            return {
                "answer": answer,
                "cited": evidence,
                "model_answer": True,
                "steps": [_emit(runtime, "composer", "write answer", f"{len(evidence)} passages", since=t0)],
            }
        except LLMError as exc:
            log.warning("model unavailable, quoting passages", extra={"reason": str(exc)})
    return {
        "answer": _verbatim(evidence),
        "cited": evidence,
        "model_answer": False,
        "steps": [
            _emit(
                runtime, "composer", "quote passages", f"{min(len(evidence), MAX_VERBATIM_PASSAGES)} passages", since=t0
            )
        ],
    }


async def verify_answer(state: AgentState, runtime: Runtime[Deps]) -> dict:
    t0 = time.perf_counter()
    if not state.get("model_answer"):
        return {
            "verification": Verification(passed=True, method="verbatim"),
            "steps": [_emit(runtime, "verifier", "check", "fixed or quoted text", since=t0)],
        }
    names = other_names(state["question"], runtime.context.portfolio)
    result, attempts = verify(state["answer"], state["cited"], names), state["attempts"] + 1
    # Asked about SEFS, a model may not see that it is NeuroFS and say that nothing is known.
    if names and denies_everything(state["answer"], state["cited"]):
        result.passed = False
        result.issues.append("says nothing is known, although the passages describe this project")
    detail = "every claim matched" if result.passed else f"{len(result.issues)} unsupported"
    steps = [_emit(runtime, "verifier", "check", detail, "ok" if result.passed else "failed", t0)]
    if result.passed or attempts < 2:
        return {"verification": result, "attempts": attempts, "steps": steps}
    log.warning("answer rejected twice", extra={"issues": result.issues})
    steps.append(_emit(runtime, "verifier", "replace", "quoting verified passages instead"))
    return {
        "answer": _verbatim(state["cited"]),
        "model_answer": False,
        "attempts": attempts,
        "steps": steps,
        "verification": Verification(passed=True, method="verbatim", issues=result.issues),
    }


def after_verification(state: AgentState) -> str:
    return END if state["verification"].passed else "compose"


def build_graph():
    g = StateGraph(AgentState, context_schema=Deps)
    g.add_node("supervisor", supervisor)
    g.add_node("coordinator", coordinator)
    g.add_node("compose", compose)
    g.add_node("verify", verify_answer)
    g.add_node("interview", interview_agent)
    for name, spec in SPECIALISTS.items():
        g.add_node(name, make_specialist(spec))
        g.add_edge(name, "coordinator")
    g.add_edge("interview", "coordinator")
    g.add_edge(START, "supervisor")
    targets = [*SPECIALISTS, "interview", "compose"]
    g.add_conditional_edges("supervisor", dispatch, targets)
    g.add_conditional_edges("coordinator", dispatch, targets)
    g.add_edge("compose", "verify")
    g.add_conditional_edges("verify", after_verification, ["compose", END])
    return g.compile()
