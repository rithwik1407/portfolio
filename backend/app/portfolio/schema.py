"""Typed view of /content. A null field means the owner has not supplied that fact yet."""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator
from pydantic.alias_generators import to_camel

Kind = Literal["frontend", "backend", "ai", "database", "external"]


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class TitledDetail(Model):
    title: str
    detail: str


class School(Model):
    level: str
    institution: str
    years: str
    grade: str


class Education(Model):
    field: str
    degree: str | None
    institution: str | None
    years: str | None
    grade: str | None
    earlier: list[School]


class JourneyItem(Model):
    date: str
    title: str
    detail: str
    project: str | None = None


class Contact(Model):
    email: str
    github: HttpUrl
    linkedin: HttpUrl


class Profile(Model):
    name: str
    headline: str
    roles: list[str]
    location: str
    availability: str
    intro: str
    bio: str
    about: list[str]
    focus: list[TitledDetail]
    education: Education
    journey: list[JourneyItem]
    interests: list[str]
    contact: Contact
    resume_pdf: str | None


class Status(Model):
    label: str
    detail: str


class Image(Model):
    src: str
    alt: str
    illustrative: bool = False


class Technology(Model):
    name: str
    group: Kind


class Node(Model):
    id: str
    label: str
    kind: Kind
    tech: str
    description: str
    col: int
    row: int


class Edge(Model):
    id: str
    from_: str = Field(alias="from")
    to: str
    label: str


class FlowStep(Model):
    title: str
    detail: str
    edges: list[str]


class Flow(Model):
    name: str
    steps: list[FlowStep]


class Architecture(Model):
    nodes: list[Node]
    edges: list[Edge]
    flows: list[Flow]

    @model_validator(mode="after")
    def references_exist(self):
        nodes, edges = {n.id for n in self.nodes}, {e.id for e in self.edges}
        for e in self.edges:
            if e.from_ not in nodes or e.to not in nodes:
                raise ValueError(f"edge {e.id} points to an unknown node")
        for flow in self.flows:
            for step in flow.steps:
                if unknown := set(step.edges) - edges:
                    raise ValueError(f"flow '{flow.name}' uses unknown edges {unknown}")
        return self


class Project(Model):
    slug: str
    order: int
    name: str
    category: str
    summary: str
    status: Status | None
    repo_url: HttpUrl | None
    demo_url: HttpUrl | None
    thumbnail: Image
    screenshots: list[Image]
    overview: str | None
    problem: str | None
    solution: str | None
    contribution: str | None
    team: str | None
    technologies: list[Technology]
    features: list[TitledDetail]
    challenges: list[TitledDetail]
    architecture: Architecture | None
    source: str


class SkillCategory(Model):
    id: str
    name: str
    summary: str
    skills: list[str]


class Achievement(Model):
    id: str
    title: str
    result: str
    category: str
    date: str | None
    description: str | None
    evidence_url: HttpUrl | None


class Certification(Model):
    name: str
    issuer: str
    status: Literal["Completed", "In progress"] | None


class Experience(Model):
    id: str
    role: str
    organization: str
    kind: Literal["job", "internship", "placement", "volunteer"]
    start: str | None
    end: str | None
    location: str | None = None
    summary: str
    highlights: list[str] = []


class KeyPoint(Model):
    label: str
    keywords: list[str]


class InterviewQuestion(Model):
    id: str
    level: Literal["easy", "medium", "hard"]
    question: str
    key_points: list[KeyPoint]
    model_answer: str


class InterviewTopic(Model):
    id: str
    name: str
    questions: list[InterviewQuestion]


class Portfolio(Model):
    profile: Profile
    projects: list[Project]
    skills: list[SkillCategory]
    achievements: list[Achievement]
    certifications: list[Certification]
    experiences: list[Experience]
    interview: list[InterviewTopic]

    def project(self, slug: str) -> Project | None:
        return next((p for p in self.projects if p.slug == slug), None)

    def projects_using(self, technology: str) -> list[Project]:
        """Whole words only, so Java doesn't match JavaScript."""
        wanted = re.compile(rf"(?<![\w+#]){re.escape(technology)}(?![\w+#])", re.IGNORECASE)
        return [p for p in self.projects if any(wanted.search(t.name) for t in p.technologies)]
