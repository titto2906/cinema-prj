from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import settings

config = context.config
target_metadata = None  # Dự án dùng SQL thuần trong migration (không dùng ORM autogenerate)


def run_migrations_offline() -> None:
    context.configure(url=settings.DATABASE_URL, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(settings.DATABASE_URL, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
