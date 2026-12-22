"""Structured tools. Each has a validated input, and returns verified passages and nothing else."""

import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field

from app.knowledge.chunks import Chunk
from app.knowledge.retriever import Retriever
from app.portfolio.schema import Portfolio

Facet = Literal[
    "overview",
    "purpose",
    "technologies",
    "architecture",
    "data flow",
    "features",
    "challenges",
    "contribution",
    "status and links",
]


class NoInput(BaseModel):
    pass


class ProfileInput(BaseModel):
    section: Literal["introduction", "focus", "education", "contact", "journey"]


class ProjectInput(BaseModel):
    slug: str = Field(description="Project slug, for example morning-pulse-ai")
    facets: list[Facet] = Field(min_length=1, max_length=4)


class ProjectSearchInput(BaseModel):
    query: str = Field(min_length=2, max_length=200)


class TechnologyInput(BaseModel):
    technology: str = Field(min_length=1, max_length=60)


class AchievementInput(BaseModel):
    kind: Literal["awards", "certifications", "all"] = "all"


class ExperienceInput(BaseModel):
    kind: Literal["work", "volunteering", "all"] = "all"


class SkillsInput(BaseModel):
    categories: list[Literal["programming", "frontend", "backend", "databases", "ai-ml", "engineering"]] = Field(
        default_factory=list, description="Leave empty for every category"
    )


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    input: type[BaseModel]
    run: Callable[[BaseModel], list[Chunk]]

    def declaration(self) -> dict:
        schema = self.input.model_json_schema()
        schema.pop("title", None)
        return {"name": self.name, "description": self.description, "parameters": schema}


class ToolError(Exception):
    pass


class Toolbox:
    def __init__(self, pf: Portfolio, retriever: Retriever) -> None:
        self.pf, self.retriever = pf, retriever
        tools = [
            Tool("get_profile", "Read one section of the verified profile.", ProfileInput, self._profile),
            Tool("get_project", "Read chosen facets of one project.", ProjectInput, self._project),
            Tool("list_projects", "List every project with its summary.", NoInput, self._list_projects),
            Tool(
                "search_projects",
                "Find projects by topic, capability or problem.",
                ProjectSearchInput,
                self._search_projects,
            ),
            Tool(
                "get_skills", "Read skill categories, with the projects that use each skill.", SkillsInput, self._skills
            ),
            Tool(
                "find_projects_by_technology",
                "Find projects built with a technology.",
                TechnologyInput,
                self._by_technology,
            ),
            Tool(
                "get_achievements",
                "Read awards, certifications or both.",
                AchievementInput,
                self._achievements,
            ),
            Tool(
                "get_resume",
                "Read the résumé summary: introduction, education, skills and achievements.",
                NoInput,
                self._resume,
            ),
            Tool(
                "get_experience",
                "Read jobs and internships, volunteering or both.",
                ExperienceInput,
                self._experience,
            ),
        ]
        self._tools = {t.name: t for t in tools}

    def declarations(self, names: list[str]) -> list[dict]:
        return [self._tools[n].declaration() for n in names]

    def call(self, name: str, arguments: dict, allowed: list[str]) -> list[Chunk]:
        if name not in allowed:
            raise ToolError(f"tool {name} is not available to this agent")
        tool = self._tools[name]
        try:
            return tool.run(tool.input.model_validate(arguments))
        except ValueError as exc:
            raise ToolError(f"invalid input for {name}") from exc

    # --- implementations ---------------------------------------------------------------------

    def _by_id(self, *ids: str) -> list[Chunk]:
        return [c for i in ids if (c := self.retriever.get(i))]

    def _profile(self, args: ProfileInput) -> list[Chunk]:
        return self._by_id(f"profile:{args.section}")

    def _project(self, args: ProjectInput) -> list[Chunk]:
        if not self.pf.project(args.slug):
            raise ToolError(f"no project called {args.slug}")
        out: list[Chunk] = []
        for facet in args.facets:
            if facet == "data flow":
                flows = self.retriever.with_prefix(f"project:{args.slug}:flow")
                out += flows or self._by_id(f"project:{args.slug}:architecture")
            else:
                out += self._by_id(f"project:{args.slug}:{facet}")
        return out

    def _summary(self, slug: str) -> Chunk:
        p = self.pf.project(slug)
        assert p  # noqa: S101 - slugs come from the portfolio itself
        text = f"{p.name} ({p.category}): {p.summary}"
        if p.technologies:
            text += f" Built with {', '.join(t.name for t in p.technologies)}."
        return Chunk(
            id=f"project:{slug}:summary",
            kind="project",
            title=p.name,
            text=text,
            source=p.source,
            url=f"/projects/{slug}",
        )

    def _list_projects(self, _: BaseModel) -> list[Chunk]:
        return [self._summary(p.slug) for p in self.pf.projects]

    def _search_projects(self, args: ProjectSearchInput) -> list[Chunk]:
        slugs = list(
            dict.fromkeys(
                c.id.split(":")[1] for c in self.retriever.search(args.query, {"project"}, limit=8) if not c.missing
            )
        )
        named = [
            p.slug
            for p in self.pf.projects
            if re.search(r"\b" + re.escape(args.query.lower()) + r"\b", f"{p.category} {p.summary}".lower())
        ]
        return [self._summary(s) for s in list(dict.fromkeys(named + slugs))[:3]]

    def _skills(self, args: SkillsInput) -> list[Chunk]:
        return self._by_id(*(f"skill:{c}" for c in args.categories)) or self.retriever.with_prefix("skill:")

    def _by_technology(self, args: TechnologyInput) -> list[Chunk]:
        if used := [self._summary(p.slug) for p in self.pf.projects_using(args.technology)]:
            return used
        listed = any(args.technology.lower() == s.lower() for c in self.pf.skills for s in c.skills)
        name = args.technology
        text = (
            f"No project in this portfolio lists {name}."
            if listed
            else f"{name} is not listed among Rithwik's skills or project technologies."
        )
        return [
            Chunk(
                id=f"skill:absent:{name.lower()}",
                kind="skill",
                title=name,
                text=text,
                source="Skills",
                url="/#skills",
                missing=True,
            )
        ]

    def _achievements(self, args: AchievementInput) -> list[Chunk]:
        found = self.retriever.with_prefix("achievement:")
        if args.kind == "all":
            return found
        return [c for c in found if (c.id == "achievement:certifications") == (args.kind == "certifications")]

    def _experience(self, args: ExperienceInput) -> list[Chunk]:
        volunteering = {f"experience:{x.id}" for x in self.pf.experiences if x.kind == "volunteer"}
        found = self.retriever.with_prefix("experience:")
        if args.kind == "all":
            return found
        return [c for c in found if (c.id in volunteering) == (args.kind == "volunteering")]

    def _resume(self, _: BaseModel) -> list[Chunk]:
        return [
            *self._by_id("profile:introduction", "profile:education"),
            *self.retriever.with_prefix("experience:"),
            *self.retriever.with_prefix("achievement:"),
        ]
