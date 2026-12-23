"""Deterministic intent rules.

They answer the common cases in microseconds. The supervisor asks the model only when these rules are
unsure, which keeps latency and cost down and lets routing work with no model at all.
"""

import re

from app.agents.state import AgentName, RoutePlan, Turn
from app.knowledge.retriever import Retriever
from app.portfolio.schema import Portfolio

PATTERNS: dict[AgentName, list[tuple[str, int]]] = {
    "interview": [
        (r"\b(interview|quiz|practi[cs]e|mock)\b.{0,40}\b(question|me|him|round|session)\b", 4),
        (r"\b(ask|give|test)\b.{0,20}\b(me|him|us)\b.{0,40}\bquestions?\b", 4),
        (r"\binterview (question|simulator|practice)", 4),
    ],
    "resume": [
        (r"\b(resume|résumé|cv|curriculum vitae)\b", 4),
        (r"\b(career|professional) (summary|overview|history)\b", 4),
        (r"\b(work|job|professional|industry) experience\b|\binternships?\b|\bemployers?\b", 4),
        (r"\b(ever|has he|did he|he) work(ed|s|ing)? (at|for)\b|\bcurrent (job|role|company)\b", 4),
        (r"\b(placed|placements?|bms|bristol)\b|\bwhere (does|will|is) he work", 4),
        (r"\bvolunteer\w*|\b(student )?clubs?\b|\bextra-?curricular", 4),
        (r"\b(hire|hiring|good fit|right fit|candidate)\b", 3),
    ],
    "achievement": [
        (r"\b(achievements?|awards?|hackathons?|accomplish\w*|prizes?|finalist|winner|won)\b", 4),
        (r"\b(krithothon|codenyx|top 100)\b", 4),
        (r"\bcertificat\w*|\bcertified\b|\bcourses?\b", 4),
    ],
    "skills": [
        (r"\b(skills?|tech stack|proficien\w*|expertise|strengths?|knows?)\b", 3),
        (r"\b(which|what) (technolog\w+|tools|languages|frameworks|databases)\b", 3),
        (r"\b(backend|frontend|full[- ]stack|database|programming) (experience|skills?|knowledge)\b", 3),
        (r"\bcompare\b.{0,60}\b(backend|frontend|databases?|languages?)\b", 3),
    ],
    "profile": [
        (r"\bwho (is|are|'s)\b|\babout (him|you|rithwik|akula)\b|\bintroduc\w*|\bbackground\b|\bbio\b", 3),
        (r"\b(education|stud(y|ied|ies|ying)|college|university|degree|cgpa|gpa|graduat\w*)\b", 4),
        (r"\b(contact|email|e-mail|linkedin|reach (him|out)|get in touch|phone)\b", 4),
        (r"\b(where).{0,20}\b(based|live|located|from)\b|\blocation\b|\b(available|open to)\b", 3),
        (r"\b(interests?|hobbies|journey)\b", 3),
    ],
    "project": [
        (r"\b(projects?|architecture|data ?flow|demo|repo(sitory)?|source code)\b", 3),
        (r"\b(built|build|made|created)\b", 2),
        (r"\b(challenges?|features?)\b", 2),
    ],
}
FOLLOW_UP = re.compile(r"\b(it|its|that|this|the project|there)\b|^(and|what about|how about|why|how)\b", re.I)
GREETING = re.compile(r"^\s*(hi|hello|hey|namaste|good (morning|afternoon|evening)|thanks?|thank you)\b[\s!.,]*$", re.I)
ALIASES = {
    "sefs": "neurofs",
    "semantic entropy file system": "neurofs",
    "morning pulse": "morning-pulse-ai",
    "squad sync": "squadsync",
    "squad alert": "squadsync",
    "squad_alert": "squadsync",
    "kubernetes-mine": "kubernetes-ids",
    "kubernetes mine": "kubernetes-ids",
    "kubernetes project": "kubernetes-ids",
    "intrusion detection": "kubernetes-ids",
    "neuro fs": "neurofs",
}
CONFIDENT = 3


def find_projects(text: str, pf: Portfolio) -> list[str]:
    low = text.lower()
    names = {p.name.lower(): p.slug for p in pf.projects} | ALIASES
    found = {slug: low.index(name) for name, slug in names.items() if re.search(rf"\b{re.escape(name)}\b", low)}
    return sorted(found, key=lambda s: found[s])


def other_names(text: str, pf: Portfolio) -> dict[str, str]:
    """Names in the text that differ from the portfolio's own, such as {"SEFS": "NeuroFS"}."""
    out: dict[str, str] = {}
    for alias, slug in ALIASES.items():
        project, match = pf.project(slug), re.search(rf"\b{re.escape(alias)}\b", text, re.I)
        if project and match and alias not in project.name.lower():
            out[match.group(0)] = project.name
    return out


def scores(question: str) -> dict[AgentName, int]:
    out: dict[AgentName, int] = {}
    for agent, patterns in PATTERNS.items():
        if total := sum(w for p, w in patterns if re.search(p, question, re.I)):
            out[agent] = total
    return out


def resolve_projects(question: str, history: list[Turn], pf: Portfolio) -> list[str]:
    """Projects named in the question, or the last one discussed when it says 'it' or 'that'."""
    if named := find_projects(question, pf):
        return named
    if FOLLOW_UP.search(question):
        for turn in reversed([t for t in history if t.role == "user"]):
            if earlier := find_projects(turn.content, pf):
                return earlier[:1]
        for turn in reversed([t for t in history if t.role == "assistant"]):
            if earlier := find_projects(turn.content, pf):
                return earlier[:1]
    return []


def route_by_rules(question: str, history: list[Turn], pf: Portfolio, retriever: Retriever) -> tuple[RoutePlan, bool]:
    """Returns the plan and whether the rules are confident in it."""
    if GREETING.match(question):
        return RoutePlan(intent="greeting", reason="greeting"), True

    projects = resolve_projects(question, history, pf)
    found = scores(question)
    if "interview" in found:
        return RoutePlan(intent="interview", agents=["interview"], reason="asks for interview practice"), True
    if projects:
        # Facts about a named project belong to one agent, unless awards or a résumé are asked for as well.
        extra = [a for a in ("achievement", "resume") if found.get(a, 0) >= CONFIDENT]
        extra = [a for a in extra if a != "resume" or re.search(r"\b(resume|cv)\b", question, re.I)]
        return RoutePlan(
            intent="project", agents=["project", *extra], projects=projects, reason="names a project"
        ), True

    if re.search(r"\b(hire|hiring|good fit|right fit|suitable|candidate)\b", question, re.I):
        return RoutePlan(intent="resume", agents=["resume", "skills"], reason="asks about suitability"), True

    strong = sorted((a for a, s in found.items() if s >= CONFIDENT), key=lambda a: -found[a])
    if "project" in strong and "skills" in strong and re.search(r"\b(which|what) projects?\b", question, re.I):
        strong.remove("skills")  # "which project shows skill X" is answered from projects
    if "resume" in strong and "skills" in strong and not re.search(r"\b(and|also|compare)\b", question, re.I):
        strong.remove("skills")
    if strong:
        plan = RoutePlan(
            intent=strong[0] if len(strong) == 1 else "combined",
            agents=strong[:3],
            reason="matches " + ", ".join(strong[:3]),
        )
        return plan, len(strong) <= 2

    # No rule matched. If the portfolio clearly contains the words, send it to the owner of that passage.
    hits = retriever.search(question, limit=1)
    if hits and retriever.index.coverage(question) >= 0.5:
        owner = OWNER_OF[hits[0].kind]
        return RoutePlan(intent=owner, agents=[owner], reason="closest portfolio passage"), False
    return RoutePlan(intent="out_of_scope", reason="nothing in the portfolio matches"), False


OWNER_OF: dict[str, AgentName] = {
    "profile": "profile",
    "project": "project",
    "skill": "skills",
    "achievement": "achievement",
    "experience": "resume",
}
