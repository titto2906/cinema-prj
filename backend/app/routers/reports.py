"""Báo cáo Dashboard (Admin)."""
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Connection, text

from app.db import get_conn
from app.deps import admin_only

router = APIRouter(prefix="/reports", tags=["Reports (Admin)"], dependencies=[Depends(admin_only)])


@router.get("/revenue")
def revenue(
    date_from: date | None = None, date_to: date | None = None,
    cinema_id: int | None = None, genre: str | None = None,
    conn: Connection = Depends(get_conn),
):
    """Báo cáo 1: doanh thu vé, doanh thu combo, số vé, tỷ lệ lấp đầy; kèm doanh thu từng phim.
    Tính vé và combo ở 2 CTE riêng để tránh nhân đôi dòng khi JOIN."""
    p = {
        "d_from": date_from, "d_to": date_to, "cinema_id": cinema_id, "genre": genre,
    }
    flt = """
      AND (CAST(:d_from AS date) IS NULL OR (st.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= :d_from)
      AND (CAST(:d_to   AS date) IS NULL OR (st.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date <= :d_to)
      AND (CAST(:cinema_id AS bigint) IS NULL OR a.cinema_id = :cinema_id)
      AND (CAST(:genre AS text) IS NULL OR m.genre = :genre)
    """
    by_movie = conn.execute(text(f"""
        WITH ticket_rev AS (
            SELECT st.movie_id, COUNT(t.id) AS tickets_sold, COALESCE(SUM(t.price), 0) AS ticket_revenue
            FROM tickets t JOIN bookings b ON b.id = t.booking_id AND b.status = 'PAID'
            JOIN showtimes st ON st.id = t.showtime_id
            JOIN auditoriums a ON a.id = st.auditorium_id JOIN movies m ON m.id = st.movie_id
            WHERE true {flt} GROUP BY st.movie_id
        ), conc_rev AS (
            SELECT st.movie_id, COALESCE(SUM(bc.quantity * bc.unit_price), 0) AS concession_revenue
            FROM booking_concessions bc JOIN bookings b ON b.id = bc.booking_id AND b.status = 'PAID'
            JOIN showtimes st ON st.id = b.showtime_id
            JOIN auditoriums a ON a.id = st.auditorium_id JOIN movies m ON m.id = st.movie_id
            WHERE true {flt} GROUP BY st.movie_id
        )
        SELECT m.id AS movie_id, m.title,
               COALESCE(tr.tickets_sold, 0) AS tickets_sold,
               COALESCE(tr.ticket_revenue, 0) AS ticket_revenue,
               COALESCE(cr.concession_revenue, 0) AS concession_revenue
        FROM movies m
        LEFT JOIN ticket_rev tr ON tr.movie_id = m.id
        LEFT JOIN conc_rev cr ON cr.movie_id = m.id
        WHERE tr.movie_id IS NOT NULL OR cr.movie_id IS NOT NULL
        ORDER BY COALESCE(tr.ticket_revenue, 0) + COALESCE(cr.concession_revenue, 0) DESC
        LIMIT 50"""), p).mappings().all()

    fill = conn.execute(text(f"""
        SELECT COALESCE(SUM(v.sold_seats), 0) AS sold, COALESCE(SUM(v.total_seats), 0) AS capacity
        FROM v_showtime_seat_availability v
        JOIN showtimes st ON st.id = v.showtime_id
        JOIN auditoriums a ON a.id = st.auditorium_id JOIN movies m ON m.id = st.movie_id
        WHERE true {flt}"""), p).mappings().one()

    movies = [dict(r) for r in by_movie]
    return {
        "summary": {
            "ticket_revenue": sum(r["ticket_revenue"] for r in movies),
            "concession_revenue": sum(r["concession_revenue"] for r in movies),
            "tickets_sold": sum(r["tickets_sold"] for r in movies),
            "fill_rate_percent": round(100 * fill["sold"] / fill["capacity"], 1) if fill["capacity"] else 0,
        },
        "by_movie": movies,
    }


@router.get("/checkin")
def checkin_report(
    on_date: date | None = Query(None, alias="date"), showtime_id: int | None = None,
    conn: Connection = Depends(get_conn),
):
    """Báo cáo 2: vé quá giờ không check-in + số đơn hết hạn giữ ghế 5 phút."""
    p = {"d": on_date, "sid": showtime_id}
    flt = """AND (CAST(:d AS date) IS NULL OR (st.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = :d)
             AND (CAST(:sid AS bigint) IS NULL OR st.id = :sid)"""
    no_show = conn.execute(text(f"""
        SELECT t.id AS ticket_id, b.booking_code, u.full_name, u.phone, m.title,
               se.seat_row || se.seat_number AS seat, st.start_time
        FROM tickets t JOIN bookings b ON b.id = t.booking_id AND b.status = 'PAID'
        JOIN users u ON u.id = b.user_id JOIN showtimes st ON st.id = t.showtime_id
        JOIN movies m ON m.id = st.movie_id JOIN seats se ON se.id = t.seat_id
        WHERE t.status = 'BOOKED' AND st.end_time < now() {flt}
        ORDER BY st.start_time DESC LIMIT 500"""), p).mappings().all()
    stats = conn.execute(text(f"""
        SELECT COUNT(*) FILTER (WHERE b.status = 'EXPIRED')   AS expired_bookings,
               COUNT(*) FILTER (WHERE b.status = 'CANCELLED') AS cancelled_bookings,
               COUNT(*) FILTER (WHERE b.status = 'PAID')      AS paid_bookings,
               COUNT(*)                                       AS total_bookings
        FROM bookings b JOIN showtimes st ON st.id = b.showtime_id WHERE true {flt}"""), p).mappings().one()
    tk = conn.execute(text(f"""
        SELECT COUNT(*) FILTER (WHERE t.status = 'CHECKED_IN') AS checked_in,
               COUNT(*) FILTER (WHERE t.status = 'BOOKED')     AS not_checked_in
        FROM tickets t JOIN showtimes st ON st.id = t.showtime_id WHERE true {flt}"""), p).mappings().one()
    total = stats["total_bookings"]
    return {
        "stats": {**dict(stats), **dict(tk),
                  "cancel_rate_percent": round(100 * (stats["expired_bookings"] + stats["cancelled_bookings"]) / total, 1) if total else 0},
        "no_show_tickets": [dict(r) for r in no_show],
    }
