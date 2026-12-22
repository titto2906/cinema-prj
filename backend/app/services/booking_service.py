"""Nghiệp vụ đặt vé: giữ ghế (Transaction + SELECT ... FOR UPDATE), thanh toán, hủy, dọn đơn hết hạn."""
import secrets
import string
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.core.pricing import ticket_price


def _new_booking_code() -> str:
    return "BK" + "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(8))


def release_expired(conn: Connection, showtime_id: int | None = None) -> int:
    """Đơn PENDING quá hạn -> EXPIRED và xóa vé HELD => ghế trở lại AVAILABLE. Trả về số đơn bị hết hạn."""
    where_show = "AND showtime_id = :sid" if showtime_id is not None else ""
    sql = f"""
    WITH expired AS (
        UPDATE bookings SET status = 'EXPIRED'
        WHERE status = 'PENDING' AND expires_at <= clock_timestamp() {where_show}
        RETURNING id
    ), del AS (
        DELETE FROM tickets WHERE booking_id IN (SELECT id FROM expired) RETURNING 1
    )
    SELECT count(*) FROM expired
    """
    params = {"sid": showtime_id} if showtime_id is not None else {}
    return conn.execute(text(sql), params).scalar_one()


def recompute_total(conn: Connection, booking_id: int) -> Decimal:
    """total_amount = Σ giá vé + Σ (số lượng x đơn giá combo)  (quy tắc nghiệp vụ #3)."""
    return conn.execute(
        text("""
        UPDATE bookings b SET total_amount =
              COALESCE((SELECT SUM(price) FROM tickets WHERE booking_id = b.id), 0)
            + COALESCE((SELECT SUM(quantity * unit_price) FROM booking_concessions WHERE booking_id = b.id), 0)
        WHERE b.id = :id RETURNING total_amount"""),
        {"id": booking_id},
    ).scalar_one()


def _set_concessions(conn: Connection, booking_id: int, items: list) -> None:
    conn.execute(text("DELETE FROM booking_concessions WHERE booking_id = :b"), {"b": booking_id})
    for it in items:
        price = conn.execute(
            text("SELECT price FROM concessions WHERE id = :id AND is_available"),
            {"id": it.concession_id},
        ).scalar()
        if price is None:
            # Ném lỗi SAU khi đã INSERT bookings/tickets => cả transaction ROLLBACK (xem tests/test_rollback.py)
            raise HTTPException(400, f"Combo {it.concession_id} không tồn tại hoặc đã hết hàng")
        conn.execute(
            text("""INSERT INTO booking_concessions (booking_id, concession_id, quantity, unit_price)
                    VALUES (:b, :c, :q, :p)
                    ON CONFLICT (booking_id, concession_id)
                    DO UPDATE SET quantity = booking_concessions.quantity + EXCLUDED.quantity"""),
            {"b": booking_id, "c": it.concession_id, "q": it.quantity, "p": price},
        )


def create_booking(conn: Connection, user_id: int, showtime_id: int, seat_ids: list[int], concessions: list) -> dict:
    """Luồng 1 - bước giữ ghế. Phải gọi bên trong 1 transaction (engine.begin())."""
    seat_ids = sorted(set(seat_ids))

    st = conn.execute(
        text("""SELECT id, auditorium_id, start_time, base_price, start_time <= clock_timestamp() AS started
                FROM showtimes WHERE id = :id"""),
        {"id": showtime_id},
    ).mappings().first()
    if not st:
        raise HTTPException(404, "Suất chiếu không tồn tại")
    if st["started"]:
        raise HTTPException(400, "Suất chiếu đã bắt đầu, không thể đặt vé")

    # BƯỚC 1: khóa các dòng ghế (ORDER BY id để mọi transaction khóa cùng thứ tự => không deadlock).
    seats = conn.execute(
        text("""SELECT id, seat_type FROM seats
                WHERE auditorium_id = :aud AND id = ANY(:ids)
                ORDER BY id FOR UPDATE"""),
        {"aud": st["auditorium_id"], "ids": seat_ids},
    ).mappings().all()
    if len(seats) != len(seat_ids):
        raise HTTPException(400, "Có ghế không thuộc phòng chiếu của suất này")

    # Giải phóng ghế của các đơn hết hạn (nếu job nền chưa kịp chạy).
    release_expired(conn, showtime_id)

    # BƯỚC 2: ghế đã có người giữ/mua -> 409 Conflict (transaction bị hủy).
    taken = conn.execute(
        text("SELECT seat_id FROM tickets WHERE showtime_id = :sid AND seat_id = ANY(:ids)"),
        {"sid": showtime_id, "ids": seat_ids},
    ).scalars().all()
    if taken:
        raise HTTPException(409, {"message": "Ghế đã có người giữ hoặc đã bán", "seat_ids": list(taken)})

    # BƯỚC 3: tạo đơn PENDING, hết hạn sau HOLD_SECONDS.
    booking = conn.execute(
        text("""INSERT INTO bookings (booking_code, user_id, showtime_id, total_amount, status, expires_at)
                VALUES (:code, :uid, :sid, 0, 'PENDING', clock_timestamp() + :secs * interval '1 second')
                RETURNING id, booking_code, expires_at"""),
        {"code": _new_booking_code(), "uid": user_id, "sid": showtime_id, "secs": settings.HOLD_SECONDS},
    ).mappings().one()

    # BƯỚC 4: tạo vé HELD (UNIQUE(showtime_id, seat_id) là chốt chặn cuối cùng ở tầng DB).
    try:
        conn.execute(
            text("""INSERT INTO tickets (booking_id, showtime_id, seat_id, price, status)
                    VALUES (:b, :sid, :seat, :price, 'HELD')"""),
            [
                {"b": booking["id"], "sid": showtime_id, "seat": s["id"],
                 "price": ticket_price(st["base_price"], s["seat_type"], st["start_time"])}
                for s in seats
            ],
        )
    except IntegrityError:
        raise HTTPException(409, "Ghế vừa bị người khác giữ")

    _set_concessions(conn, booking["id"], concessions)
    total = recompute_total(conn, booking["id"])
    return {**booking, "showtime_id": showtime_id, "status": "PENDING", "total_amount": total,
            "hold_seconds": settings.HOLD_SECONDS}


def _lock_own_booking(conn: Connection, booking_id: int, user_id: int) -> dict:
    b = conn.execute(
        text("""SELECT id, user_id, status, expires_at <= clock_timestamp() AS is_expired
                FROM bookings WHERE id = :id FOR UPDATE"""),
        {"id": booking_id},
    ).mappings().first()
    if not b or b["user_id"] != user_id:   # không lộ sự tồn tại đơn của người khác
        raise HTTPException(404, "Không tìm thấy đơn đặt vé")
    return dict(b)


def update_concessions(conn: Connection, booking_id: int, user_id: int, items: list) -> dict:
    b = _lock_own_booking(conn, booking_id, user_id)
    if b["status"] != "PENDING" or b["is_expired"]:
        raise HTTPException(409, "Đơn không còn ở trạng thái chờ thanh toán")
    _set_concessions(conn, booking_id, items)
    return {"booking_id": booking_id, "total_amount": recompute_total(conn, booking_id)}


def confirm_payment(conn: Connection, booking_id: int, user_id: int, method: str) -> dict:
    """Thanh toán giả lập (mock). Muốn nối cổng thật (VNPay/MoMo...) thì thay đoạn tạo payment."""
    b = _lock_own_booking(conn, booking_id, user_id)
    if b["status"] != "PENDING":
        raise HTTPException(409, f"Đơn đang ở trạng thái {b['status']}, không thể thanh toán")
    if b["is_expired"]:
        release_expired(conn)
        raise HTTPException(409, "Đơn đã quá hạn giữ ghế 5 phút")
    total = recompute_total(conn, booking_id)
    conn.execute(
        text("""INSERT INTO payments (booking_id, amount, payment_method, transaction_code, status, paid_at)
                VALUES (:b, :amt, :m, :tx, 'SUCCESS', now())"""),
        {"b": booking_id, "amt": total, "m": method, "tx": "TXN" + secrets.token_hex(6).upper()},
    )
    conn.execute(text("UPDATE bookings SET status = 'PAID', expires_at = NULL WHERE id = :id"), {"id": booking_id})
    # mã QR duy nhất, không đoán được, sinh ngay trong DB cho từng vé
    conn.execute(
        text("""UPDATE tickets SET status = 'BOOKED',
                    qr_code = 'TK-' || replace(gen_random_uuid()::text, '-', '')
                WHERE booking_id = :id"""),
        {"id": booking_id},
    )
    return {"booking_id": booking_id, "status": "PAID", "amount_paid": total}


def cancel_booking(conn: Connection, booking_id: int, user_id: int) -> dict:
    b = _lock_own_booking(conn, booking_id, user_id)
    if b["status"] != "PENDING":
        raise HTTPException(409, "Chỉ hủy được đơn đang chờ thanh toán")
    conn.execute(text("DELETE FROM tickets WHERE booking_id = :id"), {"id": booking_id})
    conn.execute(text("UPDATE bookings SET status = 'CANCELLED' WHERE id = :id"), {"id": booking_id})
    return {"booking_id": booking_id, "status": "CANCELLED"}
