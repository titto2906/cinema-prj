# Hướng dẫn setup & vận hành Database

> Các script/migration được nhắc dưới đây (`alembic/versions/*`, `scripts/seed_*.py`, `database/sql/queries.sql`, `database/perf/perf_test.sql`, `database/backup/*.sh`) **chưa có trong khung** – Lead và Backend tự tạo theo `docs/TASKS.md`. Mục 1 và các lệnh Alembic dùng được ngay.

## 1. Khởi tạo DB
```bash
cp .env.example .env && docker compose up -d db      # PostgreSQL 16, dữ liệu nằm trong volume `pgdata`
docker compose exec db psql -U cinema -d cinema -c '\conninfo'
```
**Kết nối bằng công cụ GUI (DBeaver/pgAdmin):** host `localhost`, port `5432`, db/user/password theo `.env`.
(Cổng chỉ bind `127.0.0.1` của máy dev – không lộ ra mạng.)

Chuỗi kết nối backend (`DATABASE_URL`): `postgresql+psycopg://USER:PASS@HOST:5432/DB`
- compose cục bộ: `HOST=db` · chạy backend ngoài Docker: `HOST=localhost` · 3 VM: `HOST=<IP nội bộ VM3>`

## 2. Migration (Alembic) – nguồn sự thật duy nhất của schema
| Revision | Nội dung |
|---|---|
| `0001` | 12 bảng + PK/FK/UNIQUE/CHECK, `EXCLUDE` chống trùng lịch phòng (cần extension `btree_gist`) |
| `0002` | VIEW `v_showtime_seat_availability` |
| `0003` | 2 index đo hiệu năng: `idx_showtimes_movie_time`, `idx_bookings_user_status` |

```bash
cd backend
alembic upgrade head            # lên bản mới nhất (container backend tự chạy lệnh này khi khởi động)
alembic current                 # đang ở revision nào
alembic downgrade -1            # lùi 1 bản
alembic revision -m "them_cot_x"   # tạo migration mới (viết SQL trong upgrade()/downgrade())
```
**Quy tắc nhóm:** không bao giờ sửa DB bằng tay/GUI rồi quên migration; không sửa migration đã merge – tạo migration mới.
Khi 2 người cùng tạo migration sẽ bị "multiple heads": Lead sửa `down_revision` cho nối thẳng hàng rồi mới merge.

**Thử migration trên DB đã có dữ liệu** (rubric yêu cầu): nạp seed → `alembic downgrade 0002` → `alembic upgrade head` → đếm lại dòng.

## 3. Nạp dữ liệu
```bash
docker compose exec backend python -m scripts.seed_demo                 # DEMO: 50 user, 5 rạp, 20 phòng, 200 ghế, 30 phim, 100 suất, 200 đơn
docker compose exec backend python -m scripts.seed_demo --rows 8 --cols 10   # như trên nhưng phòng 80 ghế (sơ đồ đẹp hơn để dev UI)
docker compose exec backend python -m scripts.seed_large                # LARGE (~20 giây): bookings 120k, tickets 270k, payments 114k...
docker compose exec backend python -m scripts.create_admin you@x.vn 'MatKhauManh!'   # tạo admin thật
```
Mỗi lệnh seed **xóa sạch dữ liệu cũ** (TRUNCATE) rồi nạp lại. Mật khẩu mọi tài khoản seed: `Password@123` (chỉ dùng dev).

## 4. 8 truy vấn nghiệp vụ + VIEW
`database/sql/queries.sql` – chạy: `docker compose exec -T db psql -U cinema -d cinema < database/sql/queries.sql`

## 5. Đo hiệu năng trước/sau index (rubric)
```bash
docker compose exec backend python -m scripts.seed_large
docker compose exec -T db psql -U cinema -d cinema < database/perf/perf_test.sql | tee docs/perf-result.txt
```
Script bỏ 2 index → `EXPLAIN (ANALYZE, BUFFERS)` → tạo index → đo lại. Kết quả mẫu đã đo (PostgreSQL 16, máy dev):

| Truy vấn | Trước (Seq Scan) | Sau (Index) |
|---|---|---|
| suất chiếu của 1 phim, `movie_id + start_time` | 1.87 ms, 328 buffers | 0.09 ms, ~20 buffers |
| đơn PAID của 1 user, mới nhất trước | 8.0 ms, 2632 buffers | 0.06 ms, ~11 buffers |

Số tuyệt đối sẽ khác trên máy nhóm – **chạy lại và chụp kết quả của chính nhóm** để đưa vào báo cáo.

## 6. Backup & Restore (pg_dump / pg_restore)
```bash
./database/backup/backup.sh                                   # tạo database/backup/cinema_<ngày_giờ>.dump (giữ 14 bản)
./database/backup/restore_test.sh cinema_20261215_020000.dump # restore vào DB mới cinema_restore_test + đối chiếu số dòng từng bảng
```
Lịch tự động trên VM3 (cron): `0 2 * * * /opt/cinema/database/backup/backup.sh >> /var/log/cinema_backup.log 2>&1`
> Trên VM3 thật, thư mục backup trong compose là `/srv/cinema/backup` → chạy script với `DB_CONTAINER=<tên container db>` nếu cần.
> Backup nên được copy ra ngoài VM3 (scp/rsync sang máy khác) – backup nằm cùng ổ đĩa không bảo vệ được khi hỏng đĩa.

## 7. Bẫy thường gặp
- `alembic upgrade` báo không kết nối được → sai host trong `DATABASE_URL` (xem mục 1).
- Seed xong mà suất chiếu toàn "đã bắt đầu" → demo seed lấy mốc theo ngày chạy; chạy lại `seed_demo` trước buổi demo.
- Đổi mật khẩu Postgres trong `.env` sau khi volume đã tạo **không có tác dụng** (mật khẩu nằm trong volume). Muốn đổi: `docker compose down -v` (mất dữ liệu) hoặc `ALTER USER`.
