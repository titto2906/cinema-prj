"""Create up to two bookable future showtimes per Cinema Star demo film.
Run only against the local Docker Compose database, with --apply.
No code, movie data, existing showtimes, seats, or bookings are changed.
"""
import argparse
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from fastapi import HTTPException
from sqlalchemy import text
from app.core.config import settings
from app.db import engine
from app.services.showtime_service import create_showtime

TIMES = (9, 13, 17, 21)
PRICES = (80000, 90000, 100000)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", required=True)
    parser.parse_args()
    if engine.url.host not in ("db", "localhost", "127.0.0.1", "::1"):
        raise SystemExit("ABORT: database host is not local Docker Compose.")
    tz = ZoneInfo(settings.APP_TZ)
    now = datetime.now(tz)
    earliest = now + timedelta(minutes=30)
    created = 0
    with engine.begin() as conn:
        movies = conn.execute(text("""
            SELECT id, title, release_date FROM movies
            WHERE is_active AND poster_url LIKE '/artwork/films/film-%.webp'
            ORDER BY id
        """)).mappings().all()
        rooms = conn.execute(text("""
            SELECT a.id, a.cinema_id, a.name, c.name AS cinema
            FROM auditoriums a JOIN cinemas c ON c.id = a.cinema_id
            WHERE EXISTS (SELECT 1 FROM seats s WHERE s.auditorium_id = a.id)
            ORDER BY a.cinema_id, a.id
        """)).mappings().all()
        if not movies or len(movies) > 30 or not rooms:
            raise SystemExit("ABORT: expected 1-30 demo films and rooms with seats.")
        for i, movie in enumerate(movies):
            existing = conn.execute(text("""
                SELECT st.start_time
                FROM showtimes st
                JOIN v_showtime_seat_availability v ON v.showtime_id = st.id
                WHERE st.movie_id = :m AND st.start_time > :n
                AND v.available_seats > 0
                ORDER BY st.start_time
            """), {"m": movie["id"], "n": now}).scalars().all()
            count = len(existing)
            days_used = {x.astimezone(tz).date() for x in existing}
            first_date = max(now.date(), movie["release_date"] or now.date())
            for d in range(7):
                if count >= 2:
                    break
                day = first_date + timedelta(days=d)
                if day in days_used:
                    continue
                success = False
                # Rotate room order across films and days for varied cinemas.
                shift = (i + d * 5) % len(rooms)
                ordered = rooms[shift:] + rooms[:shift]
                for hour in TIMES:
                    start = datetime.combine(day, time(hour), tzinfo=tz)
                    if start < earliest:
                        continue
                    for room in ordered:
                        try:
                            # Isolate conflicts so one clash cannot abort this transaction.
                            with conn.begin_nested():
                                row = create_showtime(
                                    conn, movie["id"], room["id"], start,
                                    PRICES[(i + d) % len(PRICES)],
                                )
                        except HTTPException as exc:
                            if exc.status_code == 409:
                                continue
                            raise
                        created += 1
                        count += 1
                        days_used.add(day)
                        print(f"#{row['id']} | {movie['title']} | "
                              f"{start:%d/%m/%Y %H:%M} | {room['cinema']} / {room['name']}")
                        success = True
                        break
                    if success:
                        break
            if count < 2:
                raise RuntimeError(f"No sufficient room slots for {movie['title']}; rolling back all new showtimes.")
    print(f"COMMITTED: {created} new showtimes for {len(movies)} demo films.")

if __name__ == "__main__":
    main()
