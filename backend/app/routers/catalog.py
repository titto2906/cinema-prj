"""API công khai: phim, rạp, suất chiếu, sơ đồ ghế, combo."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, text

from app.db import get_conn

router = APIRouter(tags=["Catalog (public)"])


@router.get("/movies")
def list_movies(
    status: str = Query("now", pattern="^(now|upcoming|all)$"),
    q: str | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    conn: Connection = Depends(get_conn),
):
    cond = ["is_active"]
    if status == "now":
        cond.append("(release_date IS NULL OR release_date <= current_date)")
    elif status == "upcoming":
        cond.append("release_date > current_date")
    params: dict = {"limit": limit, "offset": offset}
    if q:
        cond.append("title ILIKE :q")
        params["q"] = f"%{q}%"
    rows = conn.execute(
        text(f"""SELECT id, title, duration_minutes, release_date, poster_url, genre
                 FROM movies WHERE {' AND '.join(cond)}
                 ORDER BY release_date DESC NULLS LAST, id LIMIT :limit OFFSET :offset"""),
        params,
    ).mappings().all()
    return [dict(r) for r in rows]


@router.get("/movies/{movie_id}")
def get_movie(movie_id: int, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        text("SELECT id, title, duration_minutes, release_date, poster_url, genre FROM movies WHERE id = :id"),
        {"id": movie_id},
    ).mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy phim")
    return dict(row)


@router.get("/cinemas")
def list_cinemas(conn: Connection = Depends(get_conn)):
    return [dict(r) for r in conn.execute(text("SELECT id, name, address, city, phone FROM cinemas ORDER BY name")).mappings()]


@router.get("/concessions")
def list_concessions(conn: Connection = Depends(get_conn)):
    return [dict(r) for r in conn.execute(
        text("SELECT id, name, description, price FROM concessions WHERE is_available ORDER BY id")).mappings()]


@router.get("/showtimes")
def list_showtimes(
    movie_id: int | None = None,
    cinema_id: int | None = None,
    on_date: date | None = Query(None, alias="date"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    conn: Connection = Depends(get_conn),
):
    """Truy vấn #1: tra cứu suất chiếu theo Phim / Rạp / Ngày (JOIN + WHERE + ORDER BY + LIMIT/OFFSET)."""
    cond, params = ["st.start_time > now()"], {"limit": limit, "offset": offset}
    if movie_id:
        cond.append("st.movie_id = :movie_id"); params["movie_id"] = movie_id
    if cinema_id:
        cond.append("c.id = :cinema_id"); params["cinema_id"] = cinema_id
    if on_date:
        cond = [c for c in cond if not c.startswith("st.start_time >")]
        cond.append("(st.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = :on_date"); params["on_date"] = on_date
    rows = conn.execute(
        text(f"""SELECT st.id, st.movie_id, m.title, st.start_time, st.end_time, st.base_price,
                        a.id AS auditorium_id, a.name AS auditorium, c.id AS cinema_id, c.name AS cinema,
                        v.available_seats, v.total_seats
                 FROM showtimes st
                 JOIN movies m ON m.id = st.movie_id
                 JOIN auditoriums a ON a.id = st.auditorium_id
                 JOIN cinemas c ON c.id = a.cinema_id
                 JOIN v_showtime_seat_availability v ON v.showtime_id = st.id
                 WHERE {' AND '.join(cond)}
                 ORDER BY st.start_time LIMIT :limit OFFSET :offset"""),
        params,
    ).mappings().all()
    return [dict(r) for r in rows]


@router.get("/showtimes/{showtime_id}")
def get_showtime(showtime_id: int, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        text("""SELECT st.id, st.start_time, st.end_time, st.base_price, m.id AS movie_id, m.title,
                       a.id AS auditorium_id, a.name AS auditorium, c.name AS cinema,
                       v.total_seats, v.sold_seats, v.held_seats, v.available_seats
                FROM showtimes st
                JOIN movies m ON m.id = st.movie_id
                JOIN auditoriums a ON a.id = st.auditorium_id
                JOIN cinemas c ON c.id = a.cinema_id
                JOIN v_showtime_seat_availability v ON v.showtime_id = st.id
                WHERE st.id = :id"""),
        {"id": showtime_id},
    ).mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy suất chiếu")
    return dict(row)


@router.get("/showtimes/{showtime_id}/seats")
def showtime_seats(showtime_id: int, conn: Connection = Depends(get_conn)):
    """Truy vấn #2: sơ đồ ghế + trạng thái AVAILABLE / HELD / BOOKED (LEFT JOIN seats - tickets).
    Frontend gọi lặp (polling ~5s) để cập nhật gần real-time."""
    rows = conn.execute(
        text("""SELECT se.id, se.seat_row, se.seat_number, se.seat_type,
                       CASE WHEN t.id IS NULL THEN 'AVAILABLE'
                            WHEN t.status IN ('BOOKED','CHECKED_IN') THEN 'BOOKED'
                            WHEN t.status = 'HELD' AND b.expires_at > clock_timestamp() THEN 'HELD'
                            ELSE 'AVAILABLE' END AS status
                FROM showtimes st
                JOIN seats se ON se.auditorium_id = st.auditorium_id
                LEFT JOIN tickets t ON t.seat_id = se.id AND t.showtime_id = st.id
                LEFT JOIN bookings b ON b.id = t.booking_id
                WHERE st.id = :id
                ORDER BY se.seat_row, se.seat_number"""),
        {"id": showtime_id},
    ).mappings().all()
    if not rows:
        raise HTTPException(404, "Không tìm thấy suất chiếu hoặc phòng chưa có ghế")
    return [dict(r) for r in rows]
