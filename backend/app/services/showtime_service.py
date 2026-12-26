"""Luồng 3: tạo suất chiếu + kiểm tra xung đột phòng."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

from app.core.config import settings


def create_showtime(conn: Connection, movie_id: int, auditorium_id: int, start: datetime, base_price: float) -> dict:
    if start.tzinfo is None:  # client gửi giờ không kèm múi giờ -> coi như giờ địa phương
        start = start.replace(tzinfo=ZoneInfo(settings.APP_TZ))

    duration = conn.execute(
        text("SELECT duration_minutes FROM movies WHERE id = :id AND is_active"), {"id": movie_id}
    ).scalar()
    if duration is None:
        raise HTTPException(404, "Phim không tồn tại hoặc đã ngừng chiếu")

    # end_time = start_time + thời lượng phim + 15 phút dọn phòng
    end = start + timedelta(minutes=duration + settings.ROOM_CLEANUP_MINUTES)

    # Khóa phòng để 2 admin tạo lịch cùng lúc được xử lý tuần tự.
    if not conn.execute(text("SELECT id FROM auditoriums WHERE id = :id FOR UPDATE"), {"id": auditorium_id}).first():
        raise HTTPException(404, "Phòng chiếu không tồn tại")

    # Hai khoảng thời gian đè nhau  <=>  start_A < end_B  AND  end_A > start_B
    clashes = conn.execute(
        text("""SELECT id, start_time, end_time FROM showtimes
                WHERE auditorium_id = :a AND start_time < :e AND end_time > :s ORDER BY start_time"""),
        {"a": auditorium_id, "s": start, "e": end},
    ).mappings().all()
    if clashes:
        raise HTTPException(409, {"message": "Trùng lịch chiếu trong phòng", "conflicts": [
            {"showtime_id": c["id"], "start_time": c["start_time"].isoformat(), "end_time": c["end_time"].isoformat()}
            for c in clashes]})

    try:  # EXCLUDE constraint ở DB là lớp bảo vệ thứ hai
        row = conn.execute(
            text("""INSERT INTO showtimes (movie_id, auditorium_id, start_time, end_time, base_price)
                    VALUES (:m, :a, :s, :e, :p) RETURNING id, movie_id, auditorium_id, start_time, end_time, base_price"""),
            {"m": movie_id, "a": auditorium_id, "s": start, "e": end, "p": base_price},
        ).mappings().one()
    except IntegrityError:
        raise HTTPException(409, "Trùng lịch chiếu trong phòng")
    return dict(row)
