"""Typed state shared by every node of the graph."""

import operator
from typing import Annotated, Any, Literal, TypedDict

from pydantic import BaseModel, Field

AgentName = Literal["profile", "project", "skills", "achievement", "resume", "interview"]
AGENT_LABELS: dict[str, str] = {
    "supervisor": "Supervisor",
    "profile": "Profile Agent",
    "project": "Project Expert",
    "skills": "Skills Agent",
    "achievement": "Achievement Agent",
    "resume": "Resume Agent",
    "interview": "Interview Agent",
    "composer": "Supervisor",
    "verifier": "Response verification",
}


class Evidence(BaseModel):
    """One verified passage, returned by a tool. Answers may use nothing else."""

    id: str
    agent: str
    title: str
    text: str
    source: str
    url: str
    missing: bool = False


class Step(BaseModel):
    agent: str
    action: str
    detail: str = ""
    status: Literal["ok", "failed", "skipped"] = "ok"
    ms: int = 0


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class RoutePlan(BaseModel):
    """What the supervisor decides."""

    intent: str
    agents: list[AgentName] = Field(default_factory=list)
    projects: list[str] = Field(default_factory=list, description="Project slugs the question is about")
    reason: str = ""
    # Set by the supervisor, not the model: the rules matched, so tools need no model call to choose them.
    confident: bool = Field(default=False, exclude=True)


class Handoff(BaseModel):
    from_agent: str
    to_agent: AgentName
    reason: str


class Verification(BaseModel):
    passed: bool
    issues: list[str] = Field(default_factory=list)
    method: Literal["checked", "verbatim"] = "checked"


class AgentState(TypedDict, total=False):
    question: str
    history: list[Turn]
    plan: RoutePlan
    queue: list[AgentName]
    completed: Annotated[list[str], operator.add]
    handoffs: Annotated[list[Handoff], operator.add]
    evidence: Annotated[list[Evidence], operator.add]
    errors: Annotated[list[str], operator.add]
    steps: Annotated[list[Step], operator.add]
    answer: str
    cited: list[Evidence]
    verification: Verification
    attempts: int
    model_answer: bool
    interview: dict[str, Any]
