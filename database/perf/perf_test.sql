-- Đo hiệu năng TRƯỚC / SAU khi đánh index trên bộ dữ liệu lớn.
-- Chạy:  psql "$PSQL_URL" -f database/perf/perf_test.sql | tee docs/perf-result.txt
\timing off
\pset pager off

\echo '=== CHUẨN BỊ: bỏ 2 index, cập nhật thống kê ==='
DROP INDEX IF EXISTS idx_showtimes_movie_time;
DROP INDEX IF EXISTS idx_bookings_user_status;
ANALYZE showtimes; ANALYZE bookings;

\echo
\echo '######## TRƯỚC KHI ĐÁNH INDEX ########'
\echo '--- Q-A: suất chiếu sắp tới của 1 phim (movie_id, start_time) ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, start_time, auditorium_id FROM showtimes
WHERE movie_id = 1 AND start_time >= now() - interval '30 days' ORDER BY start_time LIMIT 20;

\echo '--- Q-B: lịch sử đơn PAID của 1 user, mới nhất trước ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, booking_code, total_amount, created_at FROM bookings
WHERE user_id = 5000 AND status = 'PAID' ORDER BY created_at DESC LIMIT 20;

\echo
\echo '=== ĐÁNH INDEX ==='
CREATE INDEX idx_showtimes_movie_time ON showtimes (movie_id, start_time);
CREATE INDEX idx_bookings_user_status ON bookings (user_id, status, created_at DESC);
ANALYZE showtimes; ANALYZE bookings;

\echo
\echo '######## SAU KHI ĐÁNH INDEX ########'
\echo '--- Q-A ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, start_time, auditorium_id FROM showtimes
WHERE movie_id = 1 AND start_time >= now() - interval '30 days' ORDER BY start_time LIMIT 20;

\echo '--- Q-B ---'
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, booking_code, total_amount, created_at FROM bookings
WHERE user_id = 5000 AND status = 'PAID' ORDER BY created_at DESC LIMIT 20;
