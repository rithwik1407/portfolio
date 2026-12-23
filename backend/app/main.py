"""Application factory: wiring, middleware, health checks and start-up."""

import asyncio
import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.agents.jobs import Jobs
from app.agents.service import Assistant
from app.api import ai, portfolio
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging, request_id
from app.core.ratelimit import RateLimiter
from app.db.migrate import migrate
from app.db.session import create_db_engine, create_session_factory
from app.knowledge.chunks import build_chunks
from app.knowledge.retriever import Embedder, Retriever
from app.llm.base import LLM
from app.llm.gemini import GeminiEmbedder, GeminiLLM
from app.portfolio.loader import load_portfolio
from app.portfolio.repository import embed_missing, sync_portfolio

log = logging.getLogger("bitfolio")
MAX_BODY_BYTES = 32_768


def create_app(settings: Settings | None = None, llm: LLM | None = None, embedder: Embedder | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level, as_json=settings.is_production)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        pf = load_portfolio(settings.content_dir)
        chunks = build_chunks(pf)
        engine = create_db_engine(settings.database_url)
        sessions = create_session_factory(engine)
        model, vectors = llm, embedder
        if settings.gemini_api_key and not llm:
            model, vectors = GeminiLLM(settings), GeminiEmbedder(settings)

        def prepare() -> None:
            migrate(settings.database_url)
            with sessions() as db:
                log.info(
                    "portfolio synced" if sync_portfolio(db, pf, chunks) else "portfolio unchanged",
                    extra={"chunks": len(chunks)},
                )

        def background() -> None:
            app.state.assistant.purge_old()
            if vectors and engine.dialect.name == "postgresql":
                with sessions() as db:
                    log.info("embeddings ready", extra={"embedded": embed_missing(db, vectors)})

        async def run_background() -> None:
            try:
                await asyncio.to_thread(background)
                if settings.warm_cache_on_start:
                    log.info(
                        "common answers ready", extra={"written": await app.state.assistant.prepare_common_answers()}
                    )
            except Exception:
                log.exception("background preparation failed; keyword search still works")

        await asyncio.to_thread(prepare)
        app.state.portfolio, app.state.engine, app.state.sessions = pf, engine, sessions
        app.state.settings, app.state.limiter = settings, RateLimiter()
        app.state.jobs = Jobs()
        app.state.assistant = Assistant(settings, pf, Retriever(chunks, sessions, vectors), sessions, model)
        task = asyncio.create_task(run_background())
        log.info("ready", extra={"model": settings.gemini_model if model else "none (verified text only)"})
        yield
        task.cancel()
        await app.state.jobs.close()
        engine.dispose()

    app = FastAPI(
        title="Bitfolio API",
        version="1.0.0",
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    @app.middleware("http")
    async def observe(request: Request, call_next):
        rid = str(uuid.uuid4())
        token, started = request_id.set(rid), time.perf_counter()
        try:
            length = request.headers.get("content-length", "0")
            if request.method == "POST" and not (length.isdigit() and 0 < int(length) <= MAX_BODY_BYTES):
                response = JSONResponse({"detail": "Request body missing or too large"}, 413)
            else:
                try:
                    response = await call_next(request)
                except Exception:
                    log.exception("unhandled error")
                    response = JSONResponse({"detail": "Something went wrong. Try again."}, 500)
            response.headers.update(
                {
                    "X-Request-ID": rid,
                    "X-Content-Type-Options": "nosniff",
                    "Referrer-Policy": "no-referrer",
                    "X-Frame-Options": "DENY",
                    "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
                }
            )
            level = logging.DEBUG if request.url.path in ("/health", "/ready") else logging.INFO
            log.log(
                level,
                "request",
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status": response.status_code,
                    "ms": round((time.perf_counter() - started) * 1000),
                },
            )
            return response
        finally:
            request_id.reset(token)

    # Added last so it is the outermost layer: error responses carry CORS headers too.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        expose_headers=["Retry-After", "X-Request-ID"],
        max_age=600,
    )

    @app.exception_handler(RequestValidationError)
    async def invalid(_request: Request, exc: RequestValidationError):
        problems = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
        return JSONResponse({"detail": "Invalid request", "problems": problems}, 422)

    @app.get("/health", tags=["health"])
    async def health() -> dict:
        """Liveness: the process answers."""
        return {"status": "ok"}

    @app.get("/ready", tags=["health"])
    def ready(request: Request) -> JSONResponse:
        """Readiness: the database answers and the assistant's mode is known."""
        try:
            with request.app.state.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
            database = "ok"
        except Exception:
            log.exception("database check failed")
            database = "unavailable"
        body = {
            "status": "ok" if database == "ok" else "degraded",
            "database": database,
            "assistant": "model" if request.app.state.assistant.metered() else "verified-text",
        }
        return JSONResponse(body, 200 if database == "ok" else 503)

    app.include_router(portfolio.router)
    app.include_router(ai.router)
    return app


app = create_app()
