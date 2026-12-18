"""Bộ dữ liệu DEMO: 50 user, 5 rạp, 20 phòng, 30 phim, 100 suất chiếu, 200 đơn.

    python -m scripts.seed_demo            # xóa sạch dữ liệu cũ rồi nạp lại
    python -m scripts.seed_demo --rows 8 --cols 10   # phòng 80 ghế cho đẹp sơ đồ (mặc định theo đề: 2x5 = 10 ghế/phòng)

Tài khoản (mật khẩu chung: Password@123):
    admin@cinema.vn | staff1@cinema.vn .. staff3@cinema.vn | customer1@cinema.vn .. customer46@cinema.vn
"""
import argparse
import random
import secrets
from datetime import datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import text

from app.core.config import settings
from app.core.pricing import ticket_price
from app.db import engine
from app.services.layout import generate_layout
from scripts._common import GENRES, fix_sequences, insert_concessions, password_hash, truncate_all


def main(rows: int, cols: int) -> None:
    random.seed(42)
    tz = ZoneInfo(settings.APP_TZ)
    now = datetime.now(tz)
    pw = password_hash()

    with engine.begin() as c:
        truncate_all(c)
        insert_concessions(c)

        # users: 1 admin + 3 staff + 46 customer = 50
        users = [("Admin", "admin@cinema.vn", "0900000000", "ADMIN")]
        users += [(f"Nhân viên {i}", f"staff{i}@cinema.vn", f"09100000{i:02d}", "STAFF") for i in range(1, 4)]
        users += [(f"Khách hàng {i}", f"customer{i}@cinema.vn", f"09200{i:05d}", "CUSTOMER") for i in range(1, 47)]
        c.execute(text("INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (:n,:e,:p,:h,:r)"),
                  [{"n": n, "e": e, "p": p, "h": pw, "r": r} for n, e, p, r in users])

        # 5 rạp, 20 phòng (4 phòng/rạp), ghế theo layout
        for i in range(1, 6):
            c.execute(text("INSERT INTO cinemas (name, address, city, phone) VALUES (:n,:a,:c,:p)"),
                      {"n": f"Cinema Star {i}", "a": f"{i*10} Nguyễn Huệ", "c": ["TP.HCM", "Hà Nội", "Đà Nẵng", "Cần Thơ", "Huế"][i-1], "p": f"028300000{i}"})
        layout = generate_layout(rows, cols)
        for a in range(1, 21):
            c.execute(text("INSERT INTO auditoriums (cinema_id, name, total_seats) VALUES (:c,:n,:t)"),
                      {"c": (a - 1) // 4 + 1, "n": f"Phòng {(a - 1) % 4 + 1}", "t": len(layout)})
            c.execute(text("INSERT INTO seats (auditorium_id, seat_row, seat_number, seat_type) VALUES (:a,:r,:n,:t)"),
                      [{"a": a, "r": r, "n": n, "t": t} for r, n, t in layout])

        # 30 phim
        for m in range(1, 31):
            c.execute(text("""INSERT INTO movies (title, duration_minutes, release_date, poster_url, genre, is_active)
                              VALUES (:t,:d,:r,:p,:g,true)"""),
                      {"t": f"Phim Demo {m:02d}", "d": random.randint(85, 165),
                       "r": (now - timedelta(days=random.randint(-10, 60))).date(),
                       "p": f"https://picsum.photos/seed/cinema{m}/300/450", "g": GENRES[m % len(GENRES)]})

        # 100 suất chiếu: mỗi phòng 5 suất, ngày -2..+2 so với hôm nay, giờ 9h/13h/19h (không đè nhau)
        showtimes = []
        for i in range(100):
            aud, k = i % 20 + 1, i // 20
            hour = [9, 13, 19][(aud - 1) % 3]
            start = (now + timedelta(days=k - 2)).replace(hour=hour, minute=0, second=0, microsecond=0)
            movie_id = random.randint(1, 30)
            dur = c.execute(text("SELECT duration_minutes FROM movies WHERE id=:i"), {"i": movie_id}).scalar_one()
            end = start + timedelta(minutes=dur + settings.ROOM_CLEANUP_MINUTES)
            sid = c.execute(text("""INSERT INTO showtimes (movie_id, auditorium_id, start_time, end_time, base_price)
                                    VALUES (:m,:a,:s,:e,:p) RETURNING id"""),
                            {"m": movie_id, "a": aud, "s": start, "e": end, "p": random.choice([80000, 90000, 100000])}).scalar_one()
            showtimes.append((sid, aud, start, Decimal(c.execute(text("SELECT base_price FROM showtimes WHERE id=:i"), {"i": sid}).scalar_one())))

        seats_by_aud = {}
        for r in c.execute(text("SELECT id, auditorium_id, seat_type FROM seats ORDER BY id")).mappings():
            seats_by_aud.setdefault(r["auditorium_id"], []).append((r["id"], r["seat_type"]))
        used: set[tuple[int, int]] = set()

        # 200 đơn đặt vé
        for n in range(1, 201):
            sid, aud, start, base = random.choice(showtimes)
            user_id = random.randint(5, 50)
            free = [s for s in seats_by_aud[aud] if (sid, s[0]) not in used]
            status = random.choices(["PAID", "EXPIRED", "CANCELLED"], [0.8, 0.1, 0.1])[0]
            if status == "PAID" and not free:
                status = "CANCELLED"
            created = start - timedelta(hours=random.randint(1, 48))
            picked = random.sample(free, min(len(free), random.randint(1, 3))) if status == "PAID" else []
            tickets_total = sum(ticket_price(base, st, start) for _, st in picked)
            bid = c.execute(text("""INSERT INTO bookings (booking_code, user_id, showtime_id, total_amount, status, created_at, expires_at)
                                    VALUES (:c,:u,:s,0,:st,:ca,:ea) RETURNING id"""),
                            {"c": f"BK{n:08d}", "u": user_id, "s": sid, "st": status, "ca": created,
                             "ea": None if status == "PAID" else created + timedelta(seconds=settings.HOLD_SECONDS)}).scalar_one()
            conc_total = Decimal(0)
            if status == "PAID":
                past = start < now
                for seat_id, st in picked:
                    used.add((sid, seat_id))
                    checked = past and random.random() < 0.7
                    tid = c.execute(text("""INSERT INTO tickets (booking_id, showtime_id, seat_id, price, status, qr_code)
                                            VALUES (:b,:s,:seat,:p,:st,:qr) RETURNING id"""),
                                    {"b": bid, "s": sid, "seat": seat_id, "p": ticket_price(base, st, start),
                                     "st": "CHECKED_IN" if checked else "BOOKED", "qr": "TK-" + secrets.token_hex(16)}).scalar_one()
                    if checked:
                        c.execute(text("INSERT INTO ticket_checkins (ticket_id, staff_id, checked_in_at) VALUES (:t,:s,:at)"),
                                  {"t": tid, "s": random.randint(2, 4), "at": start - timedelta(minutes=random.randint(3, 25))})
                if random.random() < 0.5:
                    cid = random.randint(1, 8)
                    qty = random.randint(1, 3)
                    price = c.execute(text("SELECT price FROM concessions WHERE id=:i"), {"i": cid}).scalar_one()
                    c.execute(text("INSERT INTO booking_concessions (booking_id, concession_id, quantity, unit_price) VALUES (:b,:c,:q,:p)"),
                              {"b": bid, "c": cid, "q": qty, "p": price})
                    conc_total = price * qty
                total = tickets_total + conc_total
                c.execute(text("UPDATE bookings SET total_amount=:t WHERE id=:b"), {"t": total, "b": bid})
                c.execute(text("""INSERT INTO payments (booking_id, amount, payment_method, transaction_code, status, paid_at)
                                  VALUES (:b,:a,:m,:tx,'SUCCESS',:p)"""),
                          {"b": bid, "a": total, "m": random.choice(["CARD", "MOMO", "ZALOPAY", "BANKING"]),
                           "tx": "TXN" + secrets.token_hex(6).upper(), "p": created + timedelta(minutes=2)})
        fix_sequences(c)

    with engine.connect() as c:
        for t in ("users", "cinemas", "auditoriums", "seats", "movies", "showtimes", "bookings", "tickets", "payments"):
            print(f"{t:14s}", c.execute(text(f"SELECT count(*) FROM {t}")).scalar_one())
    print("Xong. Đăng nhập: admin@cinema.vn / Password@123")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--rows", type=int, default=2)
    ap.add_argument("--cols", type=int, default=5)
    a = ap.parse_args()
    main(a.rows, a.cols)
