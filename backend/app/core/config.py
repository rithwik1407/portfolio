"""Every setting comes from the environment (or backend/.env). Nothing secret has a default."""

from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    environment: str = "development"
    log_level: str = "INFO"
    content_dir: Path = BACKEND_DIR.parent / "content"

    # SQLite needs no setup. Production uses PostgreSQL with pgvector.
    database_url: str = f"sqlite:///{BACKEND_DIR / 'bitfolio.db'}"

    cors_origins: str = "http://localhost:3000"
    # A header the platform always overwrites with the visitor's address (Render: CF-Connecting-IP).
    # Leave empty unless every request passes through that platform, or visitors can forge it.
    client_ip_header: str = ""
    # Otherwise: how many proxies in front of the app append to X-Forwarded-For. 0 = use the socket address.
    trusted_proxy_count: int = 0

    gemini_api_key: SecretStr | None = None
    # The low-latency model answers first. The stronger one is the fallback.
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_models: str = "gemini-3.6-flash"
    gemini_timeout_seconds: float = 15.0
    # Local limits, shorter than the HTTP timeout: one call, then everything a visitor waits for.
    gemini_call_seconds: float = 6.0
    model_deadline_seconds: float = 9.0
    warm_cache_on_start: bool = True
    embedding_model: str = "gemini-embedding-2"

    chat_rate_limit_per_minute: int = 12
    chat_rate_limit_per_day: int = 150
    read_rate_limit_per_minute: int = 120

    max_agents_per_request: int = 4
    max_tool_calls_per_agent: int = 4
    max_llm_calls_per_request: int = 8
    max_tokens_per_request: int = 20_000
    max_tokens_per_day: int = 1_000_000
    request_timeout_seconds: float = 45.0
    session_retention_days: int = 30

    @field_validator("database_url")
    @classmethod
    def use_psycopg3(cls, url: str) -> str:
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix) :]
        return url

    @field_validator("gemini_api_key", mode="before")
    @classmethod
    def blank_key_is_none(cls, value):
        return value or None

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
