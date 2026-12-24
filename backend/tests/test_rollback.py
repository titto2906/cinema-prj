"""TRANSACTION ghi 2+ bảng (bookings + tickets + booking_concessions) có ROLLBACK khi một bước lỗi."""
import pytest
from fastapi import HTTPException
from sqlalchemy import text

from app.db import engine
from app.schemas import ConcessionItem
from app.services import booking_service as svc


def _count(showtime_id):
    with engine.connect() as c:
        b = c.execute(text("SELECT count(*) FROM bookings WHERE showtime_id=:s"), {"s": showtime_id}).scalar_one()
        t = c.execute(text("SELECT count(*) FROM tickets WHERE showtime_id=:s"), {"s": showtime_id}).scalar_one()
    return b, t


def test_rollback_when_concession_invalid(world):
    assert _count(world["showtime"]) == (0, 0)
    with pytest.raises(HTTPException) as e:
        with engine.begin() as conn:
            svc.create_booking(conn, world["users"][0], world["showtime"], world["seats"][:2],
                               [ConcessionItem(concession_id=999999999, quantity=1)])  # combo không tồn tại
    assert e.value.status_code == 400
    assert _count(world["showtime"]) == (0, 0)   # không còn booking/ticket mồ côi


def test_total_amount_equals_tickets_plus_concessions(world):
    with engine.begin() as conn:
        b = svc.create_booking(conn, world["users"][0], world["showtime"], world["seats"][:2],
                               [ConcessionItem(concession_id=world["concession"], quantity=2)])
    with engine.connect() as c:
        tickets = c.execute(text("SELECT sum(price) FROM tickets WHERE booking_id=:b"), {"b": b["id"]}).scalar_one()
    assert b["total_amount"] == tickets + 2 * 50000
