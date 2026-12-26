"""Quản trị: phim, rạp, phòng chiếu (kèm sinh ghế), suất chiếu. Chỉ ADMIN."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

from app.db import get_conn
from app.deps import admin_only
from app.schemas import AuditoriumIn, CinemaIn, MovieIn, ShowtimeIn
from app.services.layout import generate_layout
from app.services.showtime_service import create_showtime

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(admin_only)])


@router.post("/showtimes", status_code=201)
def admin_create_showtime(body: ShowtimeIn, conn: Connection = Depends(get_conn)):
    """Luồng 3: tính end_time, kiểm tra đè lịch, lưu suất chiếu."""
    return create_showtime(conn, body.movie_id, body.auditorium_id, body.start_time, body.base_price)


@router.get("/showtimes")
def admin_list_showtimes(
    auditorium_id: int | None = None, limit: int = Query(100, ge=1, le=500), offset: int = Query(0, ge=0),
    conn: Connection = Depends(get_conn),
):
    where, params = "", {"limit": limit, "offset": offset}
    if auditorium_id:
        where, params["a"] = "WHERE st.auditorium_id = :a", auditorium_id
    rows = conn.execute(
        text(f"""SELECT st.id, st.start_time, st.end_time, st.base_price, m.title, a.name AS auditorium, c.name AS cinema
                 FROM showtimes st JOIN movies m ON m.id = st.movie_id
                 JOIN auditoriums a ON a.id = st.auditorium_id JOIN cinemas c ON c.id = a.cinema_id
                 {where} ORDER BY st.start_time DESC LIMIT :limit OFFSET :offset"""), params).mappings().all()
    return [dict(r) for r in rows]


@router.delete("/showtimes/{showtime_id}", status_code=204)
def admin_delete_showtime(showtime_id: int, conn: Connection = Depends(get_conn)):
    if conn.execute(text("SELECT 1 FROM bookings WHERE showtime_id = :id LIMIT 1"), {"id": showtime_id}).first():
        raise HTTPException(409, "Suất chiếu đã có đơn đặt vé, không thể xóa")
    conn.execute(text("DELETE FROM showtimes WHERE id = :id"), {"id": showtime_id})


@router.get("/auditoriums")
def list_auditoriums(conn: Connection = Depends(get_conn)):
    return [dict(r) for r in conn.execute(text(
        """SELECT a.id, a.name, a.total_seats, c.id AS cinema_id, c.name AS cinema
           FROM auditoriums a JOIN cinemas c ON c.id = a.cinema_id ORDER BY c.name, a.name""")).mappings()]


@router.post("/movies", status_code=201)
def create_movie(body: MovieIn, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        text("""INSERT INTO movies (title, duration_minutes, release_date, poster_url, genre, is_active)
                VALUES (:title, :duration_minutes, :release_date, :poster_url, :genre, :is_active) RETURNING *"""),
        body.model_dump()).mappings().one()
    return dict(row)


@router.put("/movies/{movie_id}")
def update_movie(movie_id: int, body: MovieIn, conn: Connection = Depends(get_conn)):
    row = conn.execute(
        text("""UPDATE movies SET title=:title, duration_minutes=:duration_minutes, release_date=:release_date,
                poster_url=:poster_url, genre=:genre, is_active=:is_active WHERE id=:id RETURNING *"""),
        {**body.model_dump(), "id": movie_id}).mappings().first()
    if not row:
        raise HTTPException(404, "Không tìm thấy phim")
    return dict(row)


@router.post("/cinemas", status_code=201)
def create_cinema(body: CinemaIn, conn: Connection = Depends(get_conn)):
    try:
        row = conn.execute(
            text("INSERT INTO cinemas (name, address, city, phone) VALUES (:name,:address,:city,:phone) RETURNING *"),
            body.model_dump()).mappings().one()
    except IntegrityError:
        raise HTTPException(409, "Tên cụm rạp đã tồn tại")
    return dict(row)


@router.post("/auditoriums", status_code=201)
def create_auditorium(body: AuditoriumIn, conn: Connection = Depends(get_conn)):
    """Tạo phòng chiếu + tự sinh sơ đồ ghế rows x cols (2 bảng trong 1 transaction)."""
    layout = generate_layout(body.rows, body.cols)
    try:
        aud = conn.execute(
            text("INSERT INTO auditoriums (cinema_id, name, total_seats) VALUES (:c,:n,:t) RETURNING id, cinema_id, name, total_seats"),
            {"c": body.cinema_id, "n": body.name, "t": len(layout)}).mappings().one()
    except IntegrityError:
        raise HTTPException(409, "Cụm rạp không tồn tại hoặc tên phòng đã tồn tại")
    conn.execute(
        text("INSERT INTO seats (auditorium_id, seat_row, seat_number, seat_type) VALUES (:a,:r,:n,:t)"),
        [{"a": aud["id"], "r": r, "n": n, "t": t} for r, n, t in layout])
    return dict(aud)
