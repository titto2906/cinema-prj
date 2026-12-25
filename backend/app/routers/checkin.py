"""Luồng 2: soát vé bằng mã QR."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, text

from app.core.config import settings
from app.db import get_conn
from app.deps import staff_or_admin
from app.schemas import CheckinVerify

router = APIRouter(prefix="/checkin", tags=["Check-in (Staff/Admin)"])


@router.post("/verify")
def verify(body: CheckinVerify, staff: dict = Depends(staff_or_admin), conn: Connection = Depends(get_conn)):
    t = conn.execute(
        text("""SELECT t.id, t.status, b.status AS booking_status, st.auditorium_id, m.title,
                       se.seat_row || se.seat_number AS seat,
                       st.start_time, st.end_time,
                       clock_timestamp() < st.start_time - :open * interval '1 minute' AS too_early,
                       clock_timestamp() > st.end_time AS too_late
                FROM tickets t
                JOIN bookings b  ON b.id = t.booking_id
                JOIN showtimes st ON st.id = t.showtime_id
                JOIN movies m ON m.id = st.movie_id
                JOIN seats se ON se.id = t.seat_id
                WHERE t.qr_code = :qr
                FOR UPDATE OF t"""),   # khóa vé: 2 nhân viên quét cùng lúc chỉ 1 người thành công
        {"qr": body.qr_code, "open": settings.CHECKIN_OPEN_MINUTES},
    ).mappings().first()

    if not t:
        raise HTTPException(404, "Mã QR không hợp lệ")
    if t["booking_status"] != "PAID":
        raise HTTPException(400, "Đơn chưa thanh toán")
    if t["status"] == "CHECKED_IN":
        raise HTTPException(409, "Vé đã được soát trước đó")
    if body.auditorium_id and body.auditorium_id != t["auditorium_id"]:
        raise HTTPException(400, "Sai phòng chiếu")
    if t["too_early"]:
        raise HTTPException(400, "Chưa đến giờ soát vé")
    if t["too_late"]:
        raise HTTPException(400, "Suất chiếu đã kết thúc")

    conn.execute(text("UPDATE tickets SET status = 'CHECKED_IN' WHERE id = :id"), {"id": t["id"]})
    conn.execute(text("INSERT INTO ticket_checkins (ticket_id, staff_id) VALUES (:t, :s)"),
                 {"t": t["id"], "s": staff["id"]})
    return {"result": "OK", "ticket_id": t["id"], "movie": t["title"], "seat": t["seat"],
            "start_time": t["start_time"]}


@router.get("/lookup")
def lookup(
    code: str | None = Query(None, description="Mã đơn BKxxxxxxxx"),
    phone: str | None = Query(None, description="Số điện thoại khách"),
    _: dict = Depends(staff_or_admin), conn: Connection = Depends(get_conn),
):
    """Nhân viên tra cứu đơn theo mã đơn hoặc số điện thoại."""
    if not code and not phone:
        raise HTTPException(400, "Cần nhập mã đơn hoặc số điện thoại")
    rows = conn.execute(
        text("""SELECT b.id, b.booking_code, b.status, b.total_amount, u.full_name, u.phone,
                       m.title, st.start_time
                FROM bookings b JOIN users u ON u.id = b.user_id
                JOIN showtimes st ON st.id = b.showtime_id JOIN movies m ON m.id = st.movie_id
                WHERE (CAST(:code AS text) IS NOT NULL AND b.booking_code = :code)
                   OR (CAST(:phone AS text) IS NOT NULL AND u.phone = :phone)
                ORDER BY b.created_at DESC LIMIT 50"""),
        {"code": code, "phone": phone},
    ).mappings().all()
    return [dict(r) for r in rows]
