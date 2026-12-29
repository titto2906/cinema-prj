"""Bộ dữ liệu LỚN để đo hiệu năng (sinh bằng generate_series ngay trong PostgreSQL, ~vài chục giây).

    python -m scripts.seed_large

Quy mô: users 15.000 | cinemas 20 | auditoriums 100 | seats 15.000 | movies 1.500 | showtimes 35.000 |
        bookings 120.000 | tickets ~270.000 (chỉ đơn PAID có vé) | payments ~114.000
Không có ghế bị bán trùng: mỗi đơn lấy dải ghế riêng trong suất chiếu (UNIQUE(showtime_id, seat_id) vẫn được thỏa).
"""
import time

from sqlalchemy import text

from app.db import engine
from scripts._common import fix_sequences, insert_concessions, password_hash, truncate_all

STEPS = [
("users 15.000", """
INSERT INTO users (id, full_name, email, phone, password_hash, role, created_at)
SELECT g, 'User ' || g,
       CASE WHEN g = 1 THEN 'admin@cinema.vn' WHEN g <= 21 THEN 'staff' || (g-1) || '@cinema.vn'
            ELSE 'customer' || g || '@cinema.vn' END,
       '09' || lpad(g::text, 8, '0'), :pw,
       CASE WHEN g = 1 THEN 'ADMIN' WHEN g <= 21 THEN 'STAFF' ELSE 'CUSTOMER' END,
       now() - (g % 700) * interval '1 day'
FROM generate_series(1, 15000) g"""),
("cinemas 20", """
INSERT INTO cinemas (id, name, address, city)
SELECT g, 'Cinema ' || g, g || ' Đường số ' || g, (ARRAY['TP.HCM','Hà Nội','Đà Nẵng','Cần Thơ'])[g % 4 + 1]
FROM generate_series(1, 20) g"""),
("auditoriums 100", """
INSERT INTO auditoriums (id, cinema_id, name, total_seats)
SELECT g, (g-1) % 20 + 1, 'Phòng ' || g, 150 FROM generate_series(1, 100) g"""),
("seats 15.000 (150 ghế/phòng: 10 hàng x 15)", """
INSERT INTO seats (id, auditorium_id, seat_row, seat_number, seat_type)
SELECT g, (g-1)/150 + 1, chr(65 + ((g-1)%150)/15), (g-1)%15 + 1,
       CASE WHEN ((g-1)%150)/15 < 6 THEN 'STANDARD' WHEN ((g-1)%150)/15 < 9 THEN 'VIP' ELSE 'COUPLE' END
FROM generate_series(1, 15000) g"""),
("movies 1.500", """
INSERT INTO movies (id, title, duration_minutes, release_date, poster_url, genre, is_active)
SELECT g, 'Phim ' || g, 80 + (g*7) % 90, current_date - ((g*13) % 400),
       'https://picsum.photos/seed/m' || g || '/300/450',
       (ARRAY['Hành động','Hài','Kinh dị','Tình cảm','Hoạt hình','Khoa học viễn tưởng','Phiêu lưu','Tâm lý'])[g % 8 + 1],
       g % 10 <> 0
FROM generate_series(1, 1500) g"""),
("showtimes 35.000 (mỗi phòng 350 suất, cách nhau 6 giờ => không đè lịch)", """
INSERT INTO showtimes (id, movie_id, auditorium_id, start_time, end_time, base_price)
SELECT s.g, (s.g*37) % 1500 + 1, (s.g-1) % 100 + 1,
       date_trunc('day', now()) - interval '60 days' + ((s.g-1)/100) * interval '6 hours',
       date_trunc('day', now()) - interval '60 days' + ((s.g-1)/100) * interval '6 hours'
           + (m.duration_minutes + 15) * interval '1 minute',
       70000 + (s.g % 5) * 10000
FROM generate_series(1, 35000) AS s(g) JOIN movies m ON m.id = (s.g*37) % 1500 + 1"""),
("bookings 120.000", """
INSERT INTO bookings (id, booking_code, user_id, showtime_id, total_amount, status, created_at, expires_at)
SELECT b.g, 'BK' || lpad(b.g::text, 8, '0'), 22 + (b.g * 7919) % 14979, (b.g-1) % 35000 + 1, 0,
       CASE b.g % 20 WHEN 17 THEN 'EXPIRED' WHEN 18 THEN 'CANCELLED' ELSE 'PAID' END,
       st.start_time - ((b.g % 2880) + 10) * interval '1 minute',
       CASE WHEN b.g % 20 IN (17, 18) THEN st.start_time - ((b.g % 2880) + 5) * interval '1 minute' END
FROM generate_series(1, 120000) AS b(g) JOIN showtimes st ON st.id = (b.g-1) % 35000 + 1"""),
("tickets (đơn PAID: 2-3 vé/đơn)", """
INSERT INTO tickets (booking_id, showtime_id, seat_id, price, status, qr_code)
SELECT b.id, b.showtime_id, se.id,
       round(st.base_price * CASE se.seat_type WHEN 'VIP' THEN 1.5 WHEN 'COUPLE' THEN 2.0 ELSE 1.0 END),
       CASE WHEN st.start_time < now() AND b.id % 10 < 7 THEN 'CHECKED_IN' ELSE 'BOOKED' END,
       'TK-' || md5(b.id::text || '-' || j::text)
FROM bookings b
CROSS JOIN generate_series(0, 2) AS j
JOIN showtimes st ON st.id = b.showtime_id
JOIN seats se ON se.id = ((b.showtime_id-1) % 100) * 150 + ((b.id-1)/35000) * 3 + j + 1
WHERE b.status = 'PAID' AND j < 2 + b.id % 2"""),
("booking_concessions", """
INSERT INTO booking_concessions (booking_id, concession_id, quantity, unit_price)
SELECT b.id, b.id % 8 + 1, 1 + b.id % 3, c.price
FROM bookings b JOIN concessions c ON c.id = b.id % 8 + 1
WHERE b.status = 'PAID' AND b.id % 3 = 0"""),
("tính total_amount = vé + combo", """
UPDATE bookings b SET total_amount =
    COALESCE((SELECT SUM(price) FROM tickets t WHERE t.booking_id = b.id), 0)
  + COALESCE((SELECT SUM(quantity * unit_price) FROM booking_concessions bc WHERE bc.booking_id = b.id), 0)
  + CASE WHEN b.status <> 'PAID' THEN (SELECT base_price * 2 FROM showtimes WHERE id = b.showtime_id) ELSE 0 END"""),
("payments", """
INSERT INTO payments (booking_id, amount, payment_method, transaction_code, status, paid_at)
SELECT b.id, b.total_amount, (ARRAY['CARD','MOMO','ZALOPAY','BANKING'])[b.id % 4 + 1], 'TXN' || b.id,
       CASE b.status WHEN 'PAID' THEN 'SUCCESS' ELSE 'FAILED' END,
       CASE b.status WHEN 'PAID' THEN b.created_at + interval '2 minutes' END
FROM bookings b WHERE b.status IN ('PAID', 'CANCELLED')"""),
("ticket_checkins", """
INSERT INTO ticket_checkins (ticket_id, staff_id, checked_in_at)
SELECT t.id, 2 + t.id % 20, st.start_time - interval '10 minutes'
FROM tickets t JOIN showtimes st ON st.id = t.showtime_id WHERE t.status = 'CHECKED_IN'"""),
]


def main() -> None:
    pw = password_hash()
    t0 = time.time()
    with engine.begin() as c:
        truncate_all(c)
        insert_concessions(c)
        for name, sql in STEPS:
            t = time.time()
            c.execute(text(sql), {"pw": pw} if ":pw" in sql else {})
            print(f"  {name:75s} {time.time() - t:5.1f}s")
        fix_sequences(c)
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as c:
        c.execute(text("ANALYZE"))
        for t in ("users", "cinemas", "auditoriums", "seats", "movies", "showtimes", "bookings", "tickets", "payments", "ticket_checkins"):
            print(f"{t:16s}{c.execute(text(f'SELECT count(*) FROM {t}')).scalar_one():>10,}")
    print(f"Tổng thời gian: {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
