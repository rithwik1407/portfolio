from alembic import context
from app.core.config import get_settings
from app.db.models import Base
from app.db.session import create_db_engine

engine = create_db_engine(context.config.attributes.get("url") or get_settings().database_url)
with engine.connect() as connection:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        render_as_batch=connection.dialect.name == "sqlite",
    )
    with context.begin_transaction():
        context.run_migrations()
engine.dispose()
