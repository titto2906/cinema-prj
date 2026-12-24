"""Fixture: tạo dữ liệu riêng cho test (1 phòng 3 ghế, 1 suất chiếu tương lai, vài user) rồi dọn sạch."""
import secrets
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text

from app.core.security import hash_password
from app.db import engine


@pytest.fixture()
def world():
    tag = secrets.token_hex(4)
    with engine.begin() as c:
        cinema = c.execute(text("INSERT INTO cinemas (name, address, city) VALUES (:n,'x','x') RETURNING id"),
                           {"n": f"T-{tag}"}).scalar_one()
        aud = c.execute(text("INSERT INTO auditoriums (cinema_id, name, total_seats) VALUES (:c,'T',3) RETURNING id"),
                        {"c": cinema}).scalar_one()
        seats = [c.execute(text("INSERT INTO seats (auditorium_id, seat_row, seat_number, seat_type) VALUES (:a,'A',:n,:t) RETURNING id"),
                           {"a": aud, "n": i, "t": t}).scalar_one() for i, t in enumerate(["STANDARD", "VIP", "COUPLE"], 1)]
        movie = c.execute(text("INSERT INTO movies (title, duration_minutes) VALUES (:t, 100) RETURNING id"), {"t": f"T-{tag}"}).scalar_one()
        start = datetime.now(timezone.utc) + timedelta(days=2)
        showtime = c.execute(text("""INSERT INTO showtimes (movie_id, auditorium_id, start_time, end_time, base_price)
                                     VALUES (:m,:a,:s,:e,100000) RETURNING id"""),
                             {"m": movie, "a": aud, "s": start, "e": start + timedelta(minutes=115)}).scalar_one()
        users = [c.execute(text("INSERT INTO users (full_name,email,password_hash,role) VALUES ('t',:e,:h,'CUSTOMER') RETURNING id"),
                           {"e": f"t{i}-{tag}@test.local", "h": hash_password("x123456")}).scalar_one() for i in range(8)]
        concession = c.execute(text("INSERT INTO concessions (name, price) VALUES (:n, 50000) RETURNING id"), {"n": f"T-{tag}"}).scalar_one()
    yield {"showtime": showtime, "seats": seats, "users": users, "movie": movie, "aud": aud, "concession": concession}
    with engine.begin() as c:
        c.execute(text("DELETE FROM ticket_checkins WHERE ticket_id IN (SELECT id FROM tickets WHERE showtime_id=:s)"), {"s": showtime})
        c.execute(text("DELETE FROM payments WHERE booking_id IN (SELECT id FROM bookings WHERE showtime_id=:s)"), {"s": showtime})
        c.execute(text("DELETE FROM bookings WHERE showtime_id=:s"), {"s": showtime})  # tickets/booking_concessions cascade
        c.execute(text("DELETE FROM showtimes WHERE auditorium_id=:a"), {"a": aud})
        c.execute(text("DELETE FROM seats WHERE auditorium_id=:a"), {"a": aud})
        c.execute(text("DELETE FROM auditoriums WHERE id=:a"), {"a": aud})
        c.execute(text("DELETE FROM cinemas WHERE id=:c"), {"c": cinema})
        c.execute(text("DELETE FROM movies WHERE id=:m"), {"m": movie})
        c.execute(text("DELETE FROM concessions WHERE id=:c"), {"c": concession})
        c.execute(text("DELETE FROM users WHERE id = ANY(:u)"), {"u": users})
