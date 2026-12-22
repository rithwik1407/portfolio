from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response

from app.core.ratelimit import limit_reads
from app.portfolio import repository as repo

router = APIRouter(prefix="/api", tags=["portfolio"], dependencies=[Depends(limit_reads)])


def _cache(response: Response) -> None:
    response.headers["Cache-Control"] = "public, max-age=300"


@router.get("/profile", dependencies=[Depends(_cache)])
def get_profile(request: Request) -> dict:
    return request.app.state.portfolio.profile.model_dump(mode="json", by_alias=True)


@router.get("/projects", dependencies=[Depends(_cache)])
def list_projects(request: Request) -> list[dict]:
    with request.app.state.sessions() as db:
        return [
            {k: p[k] for k in ("slug", "name", "category", "summary", "status", "repoUrl", "demoUrl", "technologies")}
            for p in repo.read_projects(db)
        ]


@router.get("/projects/{slug}", dependencies=[Depends(_cache)])
def get_project(request: Request, slug: str = Path(pattern=r"^[a-z0-9-]{1,80}$")) -> dict:
    with request.app.state.sessions() as db:
        project = repo.read_project(db, slug)
    if not project:
        raise HTTPException(404, "Project not found")
    return project


@router.get("/skills", dependencies=[Depends(_cache)])
def get_skills(request: Request) -> list[dict]:
    pf = request.app.state.portfolio
    return [
        {
            "id": c.id,
            "name": c.name,
            "summary": c.summary,
            "skills": [{"name": s, "projects": [p.slug for p in pf.projects_using(s)]} for s in c.skills],
        }
        for c in pf.skills
    ]


@router.get("/achievements", dependencies=[Depends(_cache)])
def get_achievements(request: Request) -> list[dict]:
    with request.app.state.sessions() as db:
        return repo.read_achievements(db)
