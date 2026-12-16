"""Tạo 12 bảng nghiệp vụ + ràng buộc toàn vẹn

Revision ID: 0001
Revises:
"""
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")  # cho EXCLUDE constraint chống trùng lịch

    # 1. users
    op.execute("""
    CREATE TABLE users (
        id            BIGSERIAL PRIMARY KEY,
        full_name     VARCHAR(100) NOT NULL,
        email         VARCHAR(255) NOT NULL UNIQUE,
        phone         VARCHAR(20),
        password_hash VARCHAR(255) NOT NULL,
        role          VARCHAR(10)  NOT NULL DEFAULT 'CUSTOMER'
                      CHECK (role IN ('CUSTOMER','STAFF','ADMIN')),
        created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
    )""")

    # 2. cinemas
    op.execute("""
    CREATE TABLE cinemas (
        id      BIGSERIAL PRIMARY KEY,
        name    VARCHAR(150) NOT NULL UNIQUE,
        address VARCHAR(255) NOT NULL,
        city    VARCHAR(100) NOT NULL,
        phone   VARCHAR(20)
    )""")

    # 3. auditoriums
    op.execute("""
    CREATE TABLE auditoriums (
        id          BIGSERIAL PRIMARY KEY,
        cinema_id   BIGINT NOT NULL REFERENCES cinemas(id),
        name        VARCHAR(100) NOT NULL,
        total_seats INT NOT NULL DEFAULT 0 CHECK (total_seats >= 0),
        UNIQUE (cinema_id, name)
    )""")

    # 4. seats
    op.execute("""
    CREATE TABLE seats (
        id            BIGSERIAL PRIMARY KEY,
        auditorium_id BIGINT NOT NULL REFERENCES auditoriums(id),
        seat_row      VARCHAR(3) NOT NULL,
        seat_number   INT NOT NULL CHECK (seat_number > 0),
        seat_type     VARCHAR(10) NOT NULL DEFAULT 'STANDARD'
                      CHECK (seat_type IN ('STANDARD','VIP','COUPLE')),
        UNIQUE (auditorium_id, seat_row, seat_number)
    )""")

    # 5. movies   (genre: cột bổ sung để lọc báo cáo theo thể loại)
    op.execute("""
    CREATE TABLE movies (
        id               BIGSERIAL PRIMARY KEY,
        title            VARCHAR(200) NOT NULL,
        duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
        release_date     DATE,
        poster_url       VARCHAR(500),
        genre            VARCHAR(50),
        is_active        BOOLEAN NOT NULL DEFAULT TRUE
    )""")

    # 6. showtimes  (EXCLUDE: DB tự chặn 2 suất chiếu đè giờ trong cùng phòng)
    op.execute("""
    CREATE TABLE showtimes (
        id            BIGSERIAL PRIMARY KEY,
        movie_id      BIGINT NOT NULL REFERENCES movies(id),
        auditorium_id BIGINT NOT NULL REFERENCES auditoriums(id),
        start_time    TIMESTAMPTZ NOT NULL,
        end_time      TIMESTAMPTZ NOT NULL,
        base_price    NUMERIC(12,2) NOT NULL CHECK (base_price > 0),
        CHECK (end_time > start_time),
        CONSTRAINT showtimes_no_overlap
            EXCLUDE USING gist (auditorium_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&)
    )""")

    # 7. bookings
    op.execute("""
    CREATE TABLE bookings (
        id           BIGSERIAL PRIMARY KEY,
        booking_code VARCHAR(20) NOT NULL UNIQUE,
        user_id      BIGINT NOT NULL REFERENCES users(id),
        showtime_id  BIGINT NOT NULL REFERENCES showtimes(id),
        total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
        status       VARCHAR(10) NOT NULL DEFAULT 'PENDING'
                     CHECK (status IN ('PENDING','PAID','CANCELLED','EXPIRED')),
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at   TIMESTAMPTZ
    )""")
    op.execute("CREATE INDEX idx_bookings_showtime ON bookings (showtime_id)")  # index vận hành (không thuộc 2 index đo hiệu năng)

    # 8. tickets  (showtime_id: cột bổ sung -> UNIQUE(showtime_id, seat_id) chốt chặn cuối chống bán trùng ghế)
    op.execute("""
    CREATE TABLE tickets (
        id          BIGSERIAL PRIMARY KEY,
        booking_id  BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        showtime_id BIGINT NOT NULL REFERENCES showtimes(id),
        seat_id     BIGINT NOT NULL REFERENCES seats(id),
        price       NUMERIC(12,2) NOT NULL CHECK (price >= 0),
        status      VARCHAR(12) NOT NULL DEFAULT 'HELD'
                    CHECK (status IN ('HELD','BOOKED','CHECKED_IN')),
        qr_code     VARCHAR(100) UNIQUE,
        UNIQUE (booking_id, seat_id),
        UNIQUE (showtime_id, seat_id)
    )""")

    # 9. concessions
    op.execute("""
    CREATE TABLE concessions (
        id           BIGSERIAL PRIMARY KEY,
        name         VARCHAR(100) NOT NULL,
        description  VARCHAR(255),
        price        NUMERIC(12,2) NOT NULL CHECK (price >= 0),
        is_available BOOLEAN NOT NULL DEFAULT TRUE
    )""")

    # 10. booking_concessions
    op.execute("""
    CREATE TABLE booking_concessions (
        id            BIGSERIAL PRIMARY KEY,
        booking_id    BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
        concession_id BIGINT NOT NULL REFERENCES concessions(id),
        quantity      INT NOT NULL CHECK (quantity > 0),
        unit_price    NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
        UNIQUE (booking_id, concession_id)
    )""")

    # 11. payments
    op.execute("""
    CREATE TABLE payments (
        id               BIGSERIAL PRIMARY KEY,
        booking_id       BIGINT NOT NULL UNIQUE REFERENCES bookings(id),
        amount           NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
        payment_method   VARCHAR(20) NOT NULL,
        transaction_code VARCHAR(60),
        status           VARCHAR(10) NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING','SUCCESS','FAILED')),
        paid_at          TIMESTAMPTZ
    )""")

    # 12. ticket_checkins
    op.execute("""
    CREATE TABLE ticket_checkins (
        id            BIGSERIAL PRIMARY KEY,
        ticket_id     BIGINT NOT NULL UNIQUE REFERENCES tickets(id),
        staff_id      BIGINT NOT NULL REFERENCES users(id),
        checked_in_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )""")
    op.execute("CREATE INDEX idx_users_phone ON users (phone)")  # staff tra cứu theo số điện thoại


def downgrade() -> None:
    for t in ["ticket_checkins", "payments", "booking_concessions", "concessions", "tickets",
              "bookings", "showtimes", "movies", "seats", "auditoriums", "cinemas", "users"]:
        op.execute(f"DROP TABLE IF EXISTS {t} CASCADE")
