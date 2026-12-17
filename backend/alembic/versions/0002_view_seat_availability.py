"""VIEW v_showtime_seat_availability

Revision ID: 0002
Revises: 0001
"""
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Ghế HELD chỉ tính khi đơn chưa hết hạn -> số liệu đúng ngay cả khi job dọn dẹp chưa chạy.
    op.execute("""
    CREATE VIEW v_showtime_seat_availability AS
    SELECT s.id            AS showtime_id,
           s.movie_id,
           s.auditorium_id,
           s.start_time,
           s.end_time,
           a.total_seats,
           COUNT(t.id) FILTER (WHERE t.status IN ('BOOKED','CHECKED_IN'))                   AS sold_seats,
           COUNT(t.id) FILTER (WHERE t.status = 'HELD' AND b.expires_at > clock_timestamp()) AS held_seats,
           a.total_seats
             - COUNT(t.id) FILTER (WHERE t.status IN ('BOOKED','CHECKED_IN'))
             - COUNT(t.id) FILTER (WHERE t.status = 'HELD' AND b.expires_at > clock_timestamp()) AS available_seats
    FROM showtimes s
    JOIN auditoriums a   ON a.id = s.auditorium_id
    LEFT JOIN tickets t  ON t.showtime_id = s.id
    LEFT JOIN bookings b ON b.id = t.booking_id
    GROUP BY s.id, a.total_seats
    """)


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS v_showtime_seat_availability")
