"""Turn the portfolio into small, self-contained, sourced passages.

Missing facts become explicit "not supplied" passages, so the assistant can say so instead of guessing.
Chunk ids are stable (`kind:subject:facet`), which lets tools fetch an exact facet without a search.
"""

from collections.abc import Iterable

from pydantic import BaseModel

from app.portfolio.schema import Portfolio, Project

NOT_SUPPLIED = "has not been added to this portfolio yet"


class Chunk(BaseModel):
    id: str
    kind: str  # profile | project | skill | achievement | experience
    title: str
    text: str
    source: str
    url: str
    missing: bool = False


def _join(items: list[str]) -> str:
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def _bullets(items: Iterable[str]) -> str:
    return "".join(f"\n- {i}" for i in items)


def _project_chunks(p: Project, first_name: str) -> list[Chunk]:
    url = f"/projects/{p.slug}"
    chunks: list[Chunk] = []

    def add(facet: str, text: str | None, missing_text: str | None = None) -> None:
        if text or missing_text:
            chunks.append(
                Chunk(
                    id=f"project:{p.slug}:{facet}",
                    kind="project",
                    title=f"{p.name}: {facet}",
                    text=text or missing_text or "",
                    source=p.source,
                    url=url,
                    missing=not text,
                )
            )

    def absent(what: str) -> str:
        return f"{what} of {p.name} {NOT_SUPPLIED}."

    add(
        "overview",
        f"{p.name} ({p.category}). {p.overview}" if p.overview else None,
        f"{p.name} is listed as a project in the category {p.category}. A full description {NOT_SUPPLIED}.",
    )
    if p.problem and p.solution:
        add("purpose", f"The problem {p.name} addresses: {p.problem} The solution: {p.solution}")
    if p.technologies:
        groups: dict[str, list[str]] = {}
        for t in p.technologies:
            groups.setdefault("AI" if t.group == "ai" else t.group, []).append(t.name)
        parts = "; ".join(f"{g}: {_join(names)}" for g, names in groups.items())
        add("technologies", f"{p.name} is built with these technologies. {parts}.")
    else:
        add("technologies", None, absent("The technology list"))
    if p.architecture:
        parts = _bullets(f"{n.label} ({n.tech}): {n.description}" for n in p.architecture.nodes)
        add("architecture", f"Architecture of {p.name}:{parts}")
        for flow in p.architecture.flows:
            steps = _bullets(f"{s.title}: {s.detail}" for s in flow.steps)
            add(f"flow {flow.name.lower()}", f"Data flow in {p.name}, {flow.name.lower()}, step by step:{steps}")
    else:
        add("architecture", None, absent("The architecture"))
    if p.features:
        add("features", f"Key features of {p.name}:" + _bullets(f"{f.title}: {f.detail}" for f in p.features))
    if p.challenges:
        add(
            "challenges",
            f"Engineering challenges in {p.name}:" + _bullets(f"{c.title}: {c.detail}" for c in p.challenges),
        )
    role = p.contribution and f"{first_name}'s role in {p.name}: {p.contribution}"
    team = f" {p.team}" if p.team else ""
    add("contribution", role and role + team, f"{first_name}'s personal contribution to {p.name} {NOT_SUPPLIED}.{team}")
    links = [f"source code: {p.repo_url}"] if p.repo_url else []
    links += [f"live demo: {p.demo_url}"] if p.demo_url else []
    status = f"Status of {p.name}: {p.status.label}. {p.status.detail}" if p.status else None
    if status or links:
        text = " ".join(filter(None, [status, f"Links for {p.name}: {_join(links)}." if links else None]))
        add("status and links", text + ("" if p.demo_url else " No live demo link has been supplied."))
    else:
        add("status and links", None, f"Information on the status and links of {p.name} {NOT_SUPPLIED}.")
    return chunks


def build_chunks(pf: Portfolio) -> list[Chunk]:
    pr = pf.profile
    first = pr.name.split()[-1]
    out: list[Chunk] = []

    def add(kind: str, key: str, title: str, text: str, url: str, source: str, missing: bool = False) -> None:
        out.append(
            Chunk(id=f"{kind}:{key}", kind=kind, title=title, text=text, url=url, source=source, missing=missing)
        )

    add("profile", "introduction", "Professional introduction", pr.bio, "/about", "Profile")
    add(
        "profile",
        "focus",
        "Areas of work",
        f"{first}'s areas of work. "
        + " ".join(f"{f.title}: {f.detail}" for f in pr.focus)
        + f" Interests: {_join(pr.interests)}.",
        "/about",
        "Profile",
    )
    e = pr.education
    details = [d for d in (e.degree, e.institution, e.years) if d]
    add(
        "profile",
        "education",
        "Education",
        f"{first}'s field of study is {e.field}. "
        + (
            " ".join(f"{d}." for d in details)
            if details
            else "The degree, institution and dates have not been added to this portfolio yet."
        ),
        "/about",
        "Profile",
    )
    add(
        "profile",
        "contact",
        "Contact",
        f"{first} can be reached by email at {pr.contact.email}. GitHub: {pr.contact.github}. "
        f"LinkedIn: {pr.contact.linkedin}. Location: {pr.location}. {pr.availability}.",
        "/contact",
        "Profile",
    )
    add(
        "profile",
        "journey",
        "Technical journey",
        f"{first}'s technical journey, dated from repository history. "
        + " ".join(f"{j.date}, {j.title}: {j.detail}" for j in pr.journey),
        "/about",
        "Repository history",
    )

    for p in pf.projects:
        out.extend(_project_chunks(p, first))

    for c in pf.skills:
        lines = []
        for s in c.skills:
            used = [p.name for p in pf.projects_using(s)]
            lines.append(f"{s} (used in {_join(used)})" if used else s)
        add(
            "skill",
            c.id,
            f"{c.name} skills",
            f"Skills in {c.name if c.name.startswith('AI') else c.name.lower()}: {_join(lines)}.",
            "/#skills",
            "Skills",
        )

    for a in pf.achievements:
        extra = f" {a.description}" if a.description else ""
        when = f" Date: {a.date}." if a.date else ""
        add(
            "achievement",
            a.id,
            a.title,
            f"{a.title}: {a.result} ({a.category.lower()}).{when}{extra}",
            "/achievements",
            "Achievements",
        )

    if pf.experiences:
        for x in pf.experiences:
            add(
                "experience",
                x.id,
                f"{x.role}, {x.organization}",
                f"{x.role} at {x.organization} ({x.kind}), {x.start} to {x.end or 'present'}. {x.summary} "
                + " ".join(x.highlights),
                "/experience",
                "Experience",
            )
    else:
        add(
            "experience",
            "none",
            "Professional experience",
            f"{first}'s professional experience and internships have not been added to this portfolio yet. "
            "The projects show the work available so far.",
            "/experience",
            "Experience",
            missing=True,
        )
    return out
