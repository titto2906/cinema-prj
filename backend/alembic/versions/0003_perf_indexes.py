"""2 index phục vụ đo hiệu năng (EXPLAIN ANALYZE trước/sau)

Revision ID: 0003
Revises: 0002
"""
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE INDEX idx_showtimes_movie_time ON showtimes (movie_id, start_time)")
    op.execute("CREATE INDEX idx_bookings_user_status ON bookings (user_id, status, created_at DESC)")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS idx_bookings_user_status")
    op.execute("DROP INDEX IF EXISTS idx_showtimes_movie_time")
