from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, text

from app.db import get_conn
from app.deps import any_user, customer_only
from app.schemas import BookingCreate, ConcessionsUpdate
from app.services import booking_service as svc

router = APIRouter(prefix="/bookings", tags=["Bookings"])

_BOOKING_SELECT = """
SELECT b.id, b.booking_code, b.status, b.total_amount, b.created_at, b.expires_at,
       m.title AS movie_title, st.id AS showtime_id, st.start_time, a.name AS auditorium, c.name AS cinema,
       COALESCE(json_agg(json_build_object(
            'ticket_id', t.id, 'seat', se.seat_row || se.seat_number, 'seat_type', se.seat_type,
            'price', t.price, 'status', t.status, 'qr_code', t.qr_code)
            ORDER BY se.seat_row, se.seat_number) FILTER (WHERE t.id IS NOT NULL), '[]') AS tickets,
       COALESCE((SELECT json_agg(json_build_object('name', cn.name, 'quantity', bc.quantity, 'unit_price', bc.unit_price))
                 FROM booking_concessions bc JOIN concessions cn ON cn.id = bc.concession_id
                 WHERE bc.booking_id = b.id), '[]') AS concessions
FROM bookings b
JOIN showtimes st ON st.id = b.showtime_id
JOIN movies m ON m.id = st.movie_id
JOIN auditoriums a ON a.id = st.auditorium_id
JOIN cinemas c ON c.id = a.cinema_id
LEFT JOIN tickets t ON t.booking_id = b.id
LEFT JOIN seats se ON se.id = t.seat_id
"""
_BOOKING_GROUP = " GROUP BY b.id, m.title, st.id, st.start_time, a.name, c.name "


@router.post("", status_code=201)
def create_booking(body: BookingCreate, user: dict = Depends(customer_only), conn: Connection = Depends(get_conn)):
    """Khởi tạo đơn + giữ ghế 5 phút. Ghế bị người khác giữ -> 409 Conflict."""
    return svc.create_booking(conn, user["id"], body.showtime_id, body.seat_ids, body.concessions)


# Lưu ý: route cố định "/my-tickets" phải khai báo TRƯỚC "/{booking_id}"
@router.get("/my-tickets")
def my_tickets(
    limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
    user: dict = Depends(customer_only), conn: Connection = Depends(get_conn),
):
    """Khách chỉ thấy đơn của chính mình (WHERE b.user_id = user hiện tại)."""
    rows = conn.execute(
        text(_BOOKING_SELECT + " WHERE b.user_id = :uid " + _BOOKING_GROUP +
             " ORDER BY b.created_at DESC LIMIT :limit OFFSET :offset"),
        {"uid": user["id"], "limit": limit, "offset": offset},
    ).mappings().all()
    return [dict(r) for r in rows]


@router.get("/{booking_id}")
def get_booking(booking_id: int, user: dict = Depends(any_user), conn: Connection = Depends(get_conn)):
    # Khách chỉ xem được đơn của mình; Staff/Admin xem tất cả. Không có -> 404 (không lộ đơn người khác).
    owner_filter = " AND b.user_id = :uid" if user["role"] == "CUSTOMER" else ""
    row = conn.execute(text(_BOOKING_SELECT + " WHERE b.id = :id" + owner_filter + _BOOKING_GROUP),
                       {"id": booking_id, "uid": user["id"]}).mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy đơn đặt vé")
    return dict(row)


@router.put("/{booking_id}/concessions")
def set_concessions(booking_id: int, body: ConcessionsUpdate, user: dict = Depends(customer_only),
                    conn: Connection = Depends(get_conn)):
    return svc.update_concessions(conn, booking_id, user["id"], body.concessions)


@router.post("/{booking_id}/cancel")
def cancel(booking_id: int, user: dict = Depends(customer_only), conn: Connection = Depends(get_conn)):
    return svc.cancel_booking(conn, booking_id, user["id"])
