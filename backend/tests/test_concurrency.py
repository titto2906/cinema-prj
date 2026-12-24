"""CA KIỂM THỬ ĐỒNG THỜI: N người cùng giữ 1 ghế VIP duy nhất -> đúng 1 người thành công, còn lại 409."""
import threading

from fastapi import HTTPException
from sqlalchemy import text

from app.db import engine
from app.services import booking_service as svc


def test_only_one_user_gets_the_last_vip_seat(world):
    vip_seat = world["seats"][1]
    n = len(world["users"])
    barrier = threading.Barrier(n)  # tất cả thread xuất phát cùng lúc
    results = []

    def worker(user_id):
        barrier.wait()
        try:
            with engine.begin() as conn:   # mỗi người = 1 transaction riêng
                svc.create_booking(conn, user_id, world["showtime"], [vip_seat], [])
            results.append("OK")
        except HTTPException as e:
            results.append(e.status_code)

    threads = [threading.Thread(target=worker, args=(u,)) for u in world["users"]]
    [t.start() for t in threads]
    [t.join() for t in threads]

    assert results.count("OK") == 1, results
    assert results.count(409) == n - 1, results
    with engine.connect() as c:
        held = c.execute(text("SELECT count(*) FROM tickets WHERE showtime_id=:s AND seat_id=:x"),
                         {"s": world["showtime"], "x": vip_seat}).scalar_one()
    assert held == 1


def test_expired_hold_is_released_and_can_be_rebooked(world):
    seat = world["seats"][0]
    with engine.begin() as c:
        b1 = svc.create_booking(c, world["users"][0], world["showtime"], [seat], [])
    with engine.begin() as c:   # giả lập quá 5 phút
        c.execute(text("UPDATE bookings SET expires_at = now() - interval '1 second' WHERE id=:i"), {"i": b1["id"]})
    with engine.begin() as c:   # người khác giữ được ghế đó ngay
        b2 = svc.create_booking(c, world["users"][1], world["showtime"], [seat], [])
    assert b2["status"] == "PENDING"
    with engine.connect() as c:
        assert c.execute(text("SELECT status FROM bookings WHERE id=:i"), {"i": b1["id"]}).scalar_one() == "EXPIRED"
