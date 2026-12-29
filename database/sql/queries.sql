-- 8 truy vấn SQL nghiệp vụ (chạy được trên cả bộ Demo lẫn Large).
-- Chạy:  psql "$PSQL_URL" -f database/sql/queries.sql      (xem database/README.md)
\timing on

-- Q1. Suất chiếu theo Phim + Rạp + Ngày (JOIN, WHERE, ORDER BY, LIMIT/OFFSET)
SELECT st.id, m.title, c.name AS cinema, a.name AS auditorium, st.start_time, st.base_price
FROM showtimes st
JOIN movies m ON m.id = st.movie_id
JOIN auditoriums a ON a.id = st.auditorium_id
JOIN cinemas c ON c.id = a.cinema_id
WHERE st.movie_id = 1 AND c.id = 20
  AND (st.start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date >= current_date - 30
ORDER BY st.start_time
LIMIT 10 OFFSET 0;

-- Q2. Sơ đồ ghế + trạng thái của 1 suất chiếu (LEFT JOIN seats - tickets)
SELECT se.seat_row, se.seat_number, se.seat_type,
       COALESCE(t.status, 'AVAILABLE') AS status
FROM showtimes st
JOIN seats se ON se.auditorium_id = st.auditorium_id
LEFT JOIN tickets t ON t.seat_id = se.id AND t.showtime_id = st.id
WHERE st.id = 100
ORDER BY se.seat_row, se.seat_number;

-- Q3. Top 5 phim doanh thu cao nhất theo tháng (JOIN 4 bảng, GROUP BY, SUM, ORDER BY DESC)
SELECT m.title, SUM(t.price) AS revenue
FROM tickets t
JOIN bookings b  ON b.id = t.booking_id AND b.status = 'PAID'
JOIN showtimes st ON st.id = t.showtime_id
JOIN movies m ON m.id = st.movie_id
WHERE date_trunc('month', st.start_time) = date_trunc('month', now() - interval '1 month')
GROUP BY m.id, m.title
ORDER BY revenue DESC
LIMIT 5;

-- Q4. Suất chiếu còn trống > 50% ghế (GROUP BY, HAVING, Subquery)
SELECT st.id, st.start_time, a.total_seats, COUNT(t.id) AS used_seats
FROM showtimes st
JOIN auditoriums a ON a.id = st.auditorium_id
LEFT JOIN tickets t ON t.showtime_id = st.id
WHERE st.start_time > now() - interval '5 days' AND st.start_time < now() + interval '5 days'
GROUP BY st.id, a.total_seats
HAVING COUNT(t.id) < a.total_seats * 0.5
ORDER BY st.start_time
LIMIT 20;

-- Q5. Khách chưa đặt vé trong 3 tháng gần nhất (NOT EXISTS)
SELECT u.id, u.full_name, u.email
FROM users u
WHERE u.role = 'CUSTOMER'
  AND NOT EXISTS (SELECT 1 FROM bookings b
                  WHERE b.user_id = u.id AND b.created_at >= now() - interval '3 months')
ORDER BY u.id
LIMIT 20;

-- Q6. Doanh thu theo cụm rạp + lũy kế (CTE + window SUM OVER)
WITH rev AS (
    SELECT c.id, c.name, SUM(p.amount) AS revenue
    FROM payments p
    JOIN bookings b ON b.id = p.booking_id
    JOIN showtimes st ON st.id = b.showtime_id
    JOIN auditoriums a ON a.id = st.auditorium_id
    JOIN cinemas c ON c.id = a.cinema_id
    WHERE p.status = 'SUCCESS'
    GROUP BY c.id, c.name
)
SELECT name, revenue, SUM(revenue) OVER (ORDER BY revenue DESC) AS running_total
FROM rev ORDER BY revenue DESC;

-- Q7. Xếp hạng combo bán chạy (Window DENSE_RANK)
SELECT c.name, SUM(bc.quantity) AS qty_sold,
       DENSE_RANK() OVER (ORDER BY SUM(bc.quantity) DESC) AS rank
FROM booking_concessions bc
JOIN concessions c ON c.id = bc.concession_id
JOIN bookings b ON b.id = bc.booking_id AND b.status = 'PAID'
GROUP BY c.id, c.name
ORDER BY rank;

-- Q8. Tỷ lệ lấp đầy theo phòng chiếu (analytic, CASE WHEN, COUNT)
SELECT a.id, a.name,
       COUNT(DISTINCT st.id) AS showtimes,
       COUNT(t.id) FILTER (WHERE t.status IN ('BOOKED','CHECKED_IN')) AS seats_sold,
       ROUND(100.0 * COUNT(t.id) FILTER (WHERE t.status IN ('BOOKED','CHECKED_IN'))
             / NULLIF(COUNT(DISTINCT st.id) * a.total_seats, 0), 1) AS fill_rate_pct,
       CASE WHEN 100.0 * COUNT(t.id) / NULLIF(COUNT(DISTINCT st.id) * a.total_seats, 0) >= 5 THEN 'CAO' ELSE 'THẤP' END AS level
FROM auditoriums a
JOIN showtimes st ON st.auditorium_id = a.id
LEFT JOIN tickets t ON t.showtime_id = st.id
GROUP BY a.id, a.name, a.total_seats
ORDER BY fill_rate_pct DESC NULLS LAST
LIMIT 20;

-- VIEW dùng cho sơ đồ ghế: số ghế trống / đã bán / đang giữ
SELECT * FROM v_showtime_seat_availability WHERE showtime_id = 100;
