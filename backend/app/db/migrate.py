"""Bring the database to the latest schema: python -m app.db.migrate"""

from alembic.config import Config

from alembic import command
from app.core.config import BACKEND_DIR, get_settings


def migrate(url: str | None = None) -> None:
    config = Config(BACKEND_DIR / "alembic.ini")
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.attributes["url"] = url or get_settings().database_url
    command.upgrade(config, "head")


if __name__ == "__main__":
    migrate()
