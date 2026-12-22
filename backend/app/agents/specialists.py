"""What each specialist may do, and how it plans tool calls when no model is available."""

import re
from collections.abc import Callable
from dataclasses import dataclass

from app.agents.state import AgentName
from app.agents.verifier import TECH as KNOWN_TECHNOLOGIES
from app.llm.base import ToolCall
from app.portfolio.schema import Portfolio


@dataclass(frozen=True)
class Specialist:
    name: AgentName
    responsibility: str
    tools: list[str]
    plan: Callable[[str, list[str], Portfolio], list[ToolCall]]


FACETS = [
    (r"\barchitect\w*|\bdesign(ed)?\b|\bcomponents?\b|\bsystem\b", ["architecture"]),
    (r"\bdata ?flow\b|\bpipeline\b|\bhow (does|do|did|is).{0,40}\b(work|working|process)\b|\bflow\b", ["data flow"]),
    (
        r"\btechnolog\w*|\bstack\b|\btools?\b|\bframeworks?\b|\bbuilt with\b|\blanguages?\b|\bdatabases?\b",
        ["technologies"],
    ),
    (
        r"\b(his|your|rithwik'?s?) (role|part|contribution)\b|\bcontribut\w*|\brole\b|\bdid he (do|build)\b|\bteam\b",
        ["contribution"],
    ),
    (r"\bchallenges?\b|\bdifficult\w*|\bhard(est)?\b|\bproblems? (did|he)\b|\btrade-?offs?\b", ["challenges"]),
    (r"\bfeatures?\b|\bcan it do\b|\bcapabilit\w*", ["features"]),
    (
        r"\bdemo\b|\blinks?\b|\brepo\w*|\bgithub\b|\bsource code\b|\bstatus\b|\bdeployed\b|\blive\b|\bfinished\b|\btest(s|ed)?\b",
        ["status and links"],
    ),
    (r"\bwhy\b|\bproblem\b|\bsolves?\b|\bpurpose\b", ["purpose"]),
]
SKILL_CATEGORIES = [
    ("programming", r"\bprogramming\b|\blanguages?\b"),
    ("frontend", r"\bfront[- ]?end\b|\bui\b"),
    ("backend", r"\bback[- ]?end\b|\bapis?\b|\bserver\b"),
    ("databases", r"\bdatabases?\b|\bsql\b"),
    ("ai-ml", r"\bai\b|\bml\b|\bmachine learning\b|\bagentic\b|\bdeep learning\b"),
    ("engineering", r"\bdevops\b|\bdeploy\w*|\bengineering\b|\bcontainers?\b"),
]


def plan_project(question: str, projects: list[str], pf: Portfolio) -> list[ToolCall]:
    if projects:
        facets: list[str] = []
        for pattern, names in FACETS:
            if re.search(pattern, question, re.I):
                facets += names
        if not facets:
            facets = ["overview", "features"]
        elif re.search(r"\bexplain\b|\bdescribe\b|\btell me about\b", question, re.I) and "overview" not in facets:
            facets = ["overview", *facets]
        slugs = projects[:3]
        return [ToolCall("get_project", {"slug": s, "facets": facets[:4]}) for s in slugs]
    if techs := _mentioned_technologies(question, pf):
        return [ToolCall("find_projects_by_technology", {"technology": techs[0]})]
    words = re.sub(
        r"\b(which|what|projects?|shows?|demonstrates?|best|his|her|the|skills?|does|did|he|has|have|is|"
        r"are|all|of|a|an|me|about|list|rithwik|akula|your|tell|worked|on|built|made|he's)\b|[?.!,]",
        " ",
        question,
        flags=re.I,
    )
    topic = " ".join(words.split())
    return [ToolCall("search_projects", {"query": topic})] if len(topic) > 2 else [ToolCall("list_projects")]


def _mentioned_technologies(question: str, pf: Portfolio) -> list[str]:
    names = {t.name for p in pf.projects for t in p.technologies} | {s for c in pf.skills for s in c.skills}
    return [
        n
        for n in sorted(names, key=len, reverse=True)
        if re.search(rf"(?<![\w+#]){re.escape(n.lower())}(?![\w+#])", question.lower())
    ]


def plan_skills(question: str, _projects: list[str], pf: Portfolio) -> list[ToolCall]:
    if techs := _mentioned_technologies(question, pf):
        owners = [c.id for c in pf.skills if any(s in techs for s in c.skills)]
        calls = [ToolCall("get_skills", {"categories": owners})] if owners else []
        return calls + [ToolCall("find_projects_by_technology", {"technology": t}) for t in techs[:2]]
    unknown = [t for t in KNOWN_TECHNOLOGIES if re.search(rf"(?<![\w+#]){re.escape(t)}(?![\w+#])", question.lower())]
    if unknown:
        return [
            ToolCall("find_projects_by_technology", {"technology": t.title() if t.isalpha() else t})
            for t in unknown[:2]
        ]
    wanted = [cid for cid, p in SKILL_CATEGORIES if re.search(p, question, re.I)]
    return [ToolCall("get_skills", {"categories": wanted})]


def plan_profile(question: str, _projects: list[str], _pf: Portfolio) -> list[ToolCall]:
    rules = [
        ("education", r"\beducation\b|\bstud\w*|\bcollege\b|\buniversity\b|\bdegree\b|\bc?gpa\b|\bgraduat\w*"),
        (
            "contact",
            r"\bcontact\b|\be-?mail\b|\blinkedin\b|\breach\b|\btouch\b|\bphone\b|\bbased\b|\blive\b|\blocat\w*|\bavailable\b|\bopen to\b",
        ),
        ("journey", r"\bjourney\b|\btimeline\b"),
        ("focus", r"\binterests?\b|\bfocus\b|\bhobb\w*"),
    ]
    sections = [s for s, p in rules if re.search(p, question, re.I)] or ["introduction", "focus"]
    return [ToolCall("get_profile", {"section": s}) for s in sections]


SPECIALISTS: dict[AgentName, Specialist] = {
    s.name: s
    for s in [
        Specialist(
            "profile", "Background, education, interests, location and contact details.", ["get_profile"], plan_profile
        ),
        Specialist(
            "project",
            "Project purpose, architecture, data flow, technology, status and contribution.",
            ["get_project", "list_projects", "search_projects", "find_projects_by_technology"],
            plan_project,
        ),
        Specialist(
            "skills",
            "Skills by category, and which projects use them.",
            ["get_skills", "find_projects_by_technology"],
            plan_skills,
        ),
        Specialist(
            "achievement",
            "Hackathons, awards and coding achievements.",
            ["get_achievements"],
            lambda *_: [ToolCall("get_achievements")],
        ),
        Specialist(
            "resume",
            "Career summary, professional experience and internships.",
            ["get_resume", "get_experience"],
            lambda q, *_: [
                ToolCall(
                    "get_experience"
                    if re.search(
                        r"\bexperience\b|\bintern\w*|\bemployers?\b|\bwork(ed|s|ing)?\b|\bjob\b|\bcompany\b", q, re.I
                    )
                    else "get_resume"
                )
            ],
        ),
    ]
}
