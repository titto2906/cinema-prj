"""Kết nối PostgreSQL. Backend là nơi DUY NHẤT nói chuyện với DB (frontend không bao giờ chạm DB)."""
from collections.abc import Iterator

from sqlalchemy import Connection, create_engine

from app.core.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,   # tự phát hiện kết nối chết (VM3 restart...)
    pool_size=10,
    max_overflow=20,
)


def get_conn() -> Iterator[Connection]:
    """Mỗi request = 1 transaction. Thành công -> COMMIT, ném exception -> ROLLBACK."""
    with engine.begin() as conn:
        yield conn
