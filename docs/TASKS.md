# Thẻ việc (TASKS) – làm theo thứ tự, commit đều

**Cách dùng:** mỗi thẻ là một việc nhỏ (½–2 ngày). Nhận thẻ → tạo nhánh `feature/<vai>-<việc>` → làm → commit nhiều lần → mở PR → Lead review → merge.
**Vai:** `LEAD` (DB + DevOps + repo), `BE` (backend), `FE1` (trang khách), `FE2` (trang staff/admin + QA). Nhóm 3 người: một bạn nhận cả `FE1` và `FE2`, làm lần lượt (FE2 làm sau, các file hai luồng không đè nhau).
**"Tham khảo":** bản đã chạy được (`reference/`) **chỉ mở sau khi tự thử ít nhất 1 lần**. Đọc để đối chiếu, không chép; tự gõ lại và hiểu từng dòng.
**Ước lượng commit:** gợi ý trong mỗi thẻ. Đừng dồn: mỗi lần chạy được thêm một phần nhỏ là commit.

## Quy tắc commit (vì giảng viên xem lịch sử)
- Mỗi người **≥ 3 commit/tuần, rải ít nhất 3 ngày khác nhau**. Không dồn vào Chủ nhật.
- Commit nhỏ, một ý, chạy được: `be: them endpoint dang ky`, `fe: ve so do ghe tu API`, `db: migration bang tickets`.
- Commit bằng **đúng tài khoản GitHub của mình** (`git config user.name/email`); không commit hộ nhau.
- Đừng commit file `.env`, `node_modules`, `*.dump`.
- Khi nhờ AI giúp: hỏi để hiểu, tự viết lại; ghi chú trong PR "đã tham khảo AI cho phần X" nếu môn yêu cầu khai báo.

---
# TUẦN 1 (16–22/11) – Nền tảng · mốc M1

### W1-L1 · LEAD · Tạo repo GitHub và đưa khung lên
- **Làm:** tạo repo (private), `git init`, commit khung, push `main`; mời 3 bạn làm Collaborator; bật branch protection cho `main` (cần PR + 1 approval); tạo GitHub Project 4 cột và 6 Milestone M1–M6; tạo Issue cho từng thẻ trong file này (có thể tạo dần theo tuần).
- **Xong khi:** mọi thành viên clone được và tạo được nhánh/PR đầu tiên.
- **Commit:** `chore: khung ban dau` (1) + `docs: cap nhat README thong tin nhom` (1).

### W1-L2 · LEAD · Chạy khung bằng Docker, sửa lỗi
- **Làm:** `cp .env.example .env`, `docker compose up --build`, mở http://localhost:8080. Dockerfile chưa build thử nên có thể lỗi: đọc log (`docker compose logs backend`), sửa. Kiểm tra mật khẩu DB trong `.env` khớp ở 2 chỗ.
- **Xong khi:** trang hiện `backend: ok, database: connected`; `docker compose down && up` vẫn chạy.
- **Commit:** `deploy: sua loi build docker` (1–3), `docs: ghi chu loi thuong gap vao README` (1).

### W1-L3 · LEAD · ERD 12 bảng + chốt quyết định schema
- **Làm:** vẽ ERD (dbdiagram.io / draw.io) theo mục 6 của đề, rồi họp nhóm chốt 8 điểm ở `KE_HOACH.md` §5 (cột `tickets.showtime_id`, `movies.genre`...). Lưu ảnh ERD `docs/erd.png`.
- **Xong khi:** ERD khớp từng cột/ràng buộc trong đề, có ghi chú các cột bổ sung.
- **Commit:** `docs: them ERD` (1), `docs: cap nhat ERD sau khi chot quyet dinh` (1).

### W1-B1 · BE · Bảo mật mật khẩu và JWT
- **Làm:** tạo `backend/app/core/security.py`: hàm băm/kiểm tra mật khẩu bằng **bcrypt**, tạo/giải mã **JWT** (claim `sub` = id user, `role`, `exp`). Lấy secret/thời hạn từ `settings`. Viết `tests/test_security.py`.
- **Gợi ý:** thư viện `bcrypt`, `PyJWT` có trong `requirements.txt`. bcrypt chỉ nhận ≤ 72 byte.
- **Xong khi:** test: băm → verify đúng; verify sai trả False; token hết hạn bị từ chối.
- **Commit:** `be: ham bam mat khau bcrypt` · `be: tao va giai ma JWT` · `test: security`.
- **Tham khảo:** `reference/backend/app/core/security.py`.

### W1-B2 · BE · Chốt API contract + schemas Pydantic
- **Làm:** đọc kỹ `docs/API.md`, góp ý sửa với FE (tên field, mã lỗi). Tạo `backend/app/schemas.py` với các model request: đăng ký, đăng nhập, tạo booking, thanh toán, check-in...
- **Gợi ý:** `EmailStr` chặn domain lạ như `.test` – với login dùng `str` thường.
- **Xong khi:** contract được cả nhóm đồng ý (comment "OK" trong PR).
- **Commit:** `docs: chinh API contract` · `be: schemas pydantic`.

### W1-F1 · FE1 + FE2 · Wireframe
- **Làm:** FE1 vẽ 5 trang khách (Login/Register, Home+Lịch chiếu, Sơ đồ ghế, Combo+Thanh toán, Vé & QR); FE2 vẽ 3 trang (Soát vé, Quản lý lịch chiếu, Dashboard 2 báo cáo). Dùng Figma hoặc giấy rồi chụp ảnh, lưu `docs/wireframe/`.
- **Xong khi:** mỗi trang ghi rõ API nào sẽ gọi (đối chiếu `API.md`).
- **Commit:** `docs: wireframe trang khach` / `docs: wireframe staff admin` (mỗi người ≥2 commit, thêm từng trang).

### W1-F2 · FE1 · Khung React: router, auth, gọi API
- **Làm:** (1) `src/api/client.js`: hàm `request()` bọc `fetch`, tự gắn `Authorization: Bearer`, ném lỗi có `status` và `detail`; (2) `src/auth.jsx`: Context lưu user/token (localStorage), `login()`/`logout()`; (3) `main.jsx` bọc `BrowserRouter` + `AuthProvider`; (4) `App.jsx` có header và `<Routes>` trống.
- **Gợi ý:** base URL luôn là `/api/v1` (tương đối) – đừng viết `http://localhost:8000`.
- **Xong khi:** đổi `App` thành có header, vẫn gọi được `/health` qua `client.js`.
- **Commit:** `fe: api client` · `fe: auth context` · `fe: router va header`.
- **Tham khảo:** `reference/frontend/src/{api/client.js,auth.jsx,App.jsx}`.

### W1-F3 · FE2 · Style chung + trang khung có dữ liệu giả
- **Làm:** `src/styles.css` (màu, nút, bảng, card); tạo 3 trang `StaffCheckin`, `AdminShowtimes`, `AdminDashboard` với **dữ liệu giả cứng trong code** để dựng giao diện trước khi API xong.
- **Xong khi:** 3 trang xem được ở các URL riêng (thêm tạm route).
- **Commit:** mỗi trang 1–2 commit.

---
# TUẦN 2 (23–29/11) – API cơ bản + trang xem phim · mốc M2

### W2-L4 · LEAD · Migration 0001: 12 bảng
- **Làm:** `alembic revision -m "init_schema"`; trong `upgrade()` viết SQL `CREATE TABLE` 12 bảng đúng ERD, kèm PK/FK/UNIQUE/CHECK. Thứ tự: users, cinemas, auditoriums, seats, movies, showtimes, bookings, tickets, concessions, booking_concessions, payments, ticket_checkins. `downgrade()` xóa ngược thứ tự.
- **Gợi ý:** `CREATE EXTENSION btree_gist` + `EXCLUDE USING gist (auditorium_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&)` để DB tự chặn trùng lịch phòng; `UNIQUE (showtime_id, seat_id)` ở `tickets`; dùng `TIMESTAMPTZ`; `BIGSERIAL` cho id.
- **Xong khi:** `alembic upgrade head` → `\dt` thấy 12 bảng; thử INSERT vi phạm CHECK/UNIQUE bị từ chối; `downgrade` rồi `upgrade` lại không lỗi.
- **Commit:** mỗi 3–4 bảng một commit (`db: bang users cinemas auditoriums seats`...), cuối cùng `db: exclude constraint chong trung lich`.
- **Tham khảo:** `reference/backend/alembic/versions/0001_init_schema.py`.

### W2-L5 · LEAD · Migration 0002: VIEW `v_showtime_seat_availability`
- **Làm:** VIEW cho mỗi suất: tổng ghế, số ghế đã bán (`BOOKED/CHECKED_IN`), đang giữ (`HELD` và đơn chưa hết hạn), còn trống.
- **Gợi ý:** `COUNT(...) FILTER (WHERE ...)`, `LEFT JOIN tickets/bookings`, `GROUP BY showtime`. Dùng `clock_timestamp()` để so `expires_at`.
- **Xong khi:** `SELECT * FROM v_showtime_seat_availability WHERE showtime_id = 1` ra số liệu đúng với dữ liệu tay.
- **Commit:** `db: view seat availability`.

### W2-L6 · LEAD · Seed dữ liệu DEMO
- **Làm:** `backend/scripts/seed_demo.py` (`python -m scripts.seed_demo`): xóa sạch (`TRUNCATE ... RESTART IDENTITY CASCADE`) rồi nạp 50 user (1 admin, 3 staff), 5 rạp, 20 phòng, 200 ghế, 30 phim, 100 suất, 200 đơn; mật khẩu băm bằng hàm của W1-B1; tham số `--rows --cols`.
- **Gợi ý:** suất chiếu cùng phòng không được đè (có `EXCLUDE`!): chia khung 9h/13h/19h. Ghế không trùng trong một suất. Tổng tiền đơn = tiền vé + combo.
- **Xong khi:** chạy 2 lần liên tiếp vẫn OK; đếm đúng số dòng.
- **Commit:** `db: seed user rap phong ghe` · `db: seed phim suat chieu` · `db: seed don dat ve`.
- **Tham khảo:** `reference/backend/scripts/seed_demo.py`.

### W2-L7 · LEAD · CI GitHub Actions
- **Làm:** `.github/workflows/ci.yml`: service `postgres:16`, cài deps, `alembic upgrade head`, `pytest`; job `npm ci && npm run build` cho frontend.
- **Xong khi:** PR hiển thị dấu ✔ khi test pass; sau đó bật "Require status checks" cho `main`.
- **Commit:** `ci: backend test` · `ci: frontend build`.

### W2-B3 · BE · Xác thực và phân quyền (deps)
- **Làm:** `backend/app/deps.py`: `get_current_user` (đọc Bearer token, giải mã, load user từ DB, 401 nếu sai) và `require_roles(*roles)` (403 nếu sai role). Tạo sẵn `customer_only`, `staff_or_admin`, `admin_only`.
- **Gợi ý:** `OAuth2PasswordBearer` giúp Swagger có nút Authorize. Dependency lấy kết nối bằng `Depends(get_conn)`.
- **Xong khi:** endpoint thử `GET /auth/me` trả 401 khi thiếu token, 200 khi có.
- **Commit:** `be: get_current_user` · `be: require_roles`.

### W2-B4 · BE · Router Auth
- **Làm:** `routers/auth.py`: `POST /auth/register` (CUSTOMER, 409 nếu trùng email), `POST /auth/login` (trả `access_token` + thông tin user), `GET /auth/me`. Đăng ký router trong `main.py`.
- **Gợi ý:** viết SQL thuần qua `conn.execute(text("..."), {...})` với tham số ràng buộc (**không** nối chuỗi → chống SQL injection). `IntegrityError` → 409.
- **Xong khi:** test bằng Swagger; viết `tests/test_auth.py` (TestClient).
- **Commit:** `be: dang ky` · `be: dang nhap` · `test: auth`.
- **Tham khảo:** `reference/backend/app/routers/auth.py`.

### W2-B5 · BE · Router Catalog: phim, rạp, combo, suất chiếu
- **Làm:** `GET /movies` (lọc `now/upcoming`, tìm `q`, phân trang), `/movies/{id}`, `/cinemas`, `/concessions`, `GET /showtimes` (lọc movie/cinema/date + `LIMIT/OFFSET`, đây là **truy vấn #1** của đề), `/showtimes/{id}` (dùng VIEW).
- **Gợi ý:** xây `WHERE` động bằng danh sách điều kiện + dict tham số; ngày chiếu so theo múi giờ VN: `(start_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`.
- **Xong khi:** Swagger trả đúng dữ liệu seed; có test cho lọc theo phim.
- **Commit:** mỗi nhóm endpoint một commit.

### W2-B6 · BE · Sơ đồ ghế `GET /showtimes/{id}/seats`
- **Làm:** trả mọi ghế của phòng kèm trạng thái `AVAILABLE/HELD/BOOKED` (**truy vấn #2**: `LEFT JOIN` seats–tickets). Ghế HELD của đơn đã hết hạn tính là AVAILABLE.
- **Xong khi:** đúng với dữ liệu seed; 404 nếu suất không tồn tại.
- **Commit:** `be: so do ghe` · `test: so do ghe`.

### W2-F4 · FE1 · Đăng nhập / Đăng ký
- **Làm:** `pages/Login.jsx`, `Register.jsx` gọi `api.login/register`; sau login lưu qua `AuthProvider`, điều hướng theo role; hiển thị lỗi từ backend. `Guard` chặn trang cần đăng nhập/role.
- **Xong khi:** đăng nhập bằng `admin@cinema.vn` → header đổi; đăng xuất được; sai mật khẩu hiện thông báo.
- **Commit:** `fe: trang dang nhap` · `fe: trang dang ky` · `fe: route guard`.

### W2-F5 · FE1 · Trang chủ + lịch chiếu
- **Làm:** `Home.jsx` (lưới phim, tab đang chiếu/sắp chiếu, ô tìm kiếm); `MovieShowtimes.jsx` (chọn rạp/ngày, danh sách suất kèm số ghế trống, link sang chọn ghế).
- **Xong khi:** thao tác lọc cho kết quả đúng; xử lý trạng thái đang tải/lỗi/rỗng.
- **Commit:** `fe: luoi phim` · `fe: tim kiem va tab` · `fe: lich chieu theo phim`.

### W2-F6 · FE2 · Menu theo role + trang 403/404
- **Làm:** thanh menu hiện mục theo role (khách: Phim/Vé của tôi; staff: Soát vé; admin: Lịch chiếu/Báo cáo). Trang "không có quyền".
- **Gợi ý:** nhớ: ẩn menu chỉ để đẹp, bảo mật thật nằm ở backend.
- **Xong khi:** đăng nhập 3 role thấy 3 menu khác nhau.
- **Commit:** `fe: menu theo role` · `fe: trang 403 404`.

---
# TUẦN 3 (30/11–6/12) – Luồng 1: giữ ghế → thanh toán → QR · mốc M3

### W3-B7 · BE · Công thức giá vé
- **Làm:** `core/pricing.py`: `ticket_price(base_price, seat_type, start_time)` = giá gốc × hệ số ghế (STANDARD 1.0 / VIP 1.5 / COUPLE 2.0) × hệ số khung giờ (sớm 0.8, chiều 1.0, tối 1.2, cuối tuần & lễ 1.3). Dùng `Decimal`, làm tròn 1 VND; đổi giờ về `Asia/Ho_Chi_Minh` trước khi xét khung.
- **Xong khi:** `tests/test_pricing.py` có ≥ 5 ca (tối T4, sáng, cuối tuần, VIP, couple).
- **Commit:** `be: he so loai ghe` · `be: he so khung gio` · `test: pricing`.

### W3-B8 · BE · ⭐ Giữ ghế (transaction + khóa dòng)
- **Làm:** `services/booking_service.py::create_booking` chạy trong **một transaction** theo đúng mục 8.1 của đề:
  1. kiểm tra suất tồn tại và chưa bắt đầu;
  2. `SELECT id, seat_type FROM seats WHERE id = ANY(:ids) AND auditorium_id = :a ORDER BY id FOR UPDATE` (`ORDER BY id` để tránh deadlock);
  3. giải phóng đơn hết hạn của suất đó; kiểm tra ghế đã có trong `tickets` của suất → ném **409**;
  4. `INSERT bookings` (PENDING, `expires_at = clock_timestamp() + 300s`), `INSERT tickets` (HELD, giá từ W3-B7);
  5. tính `total_amount`.
  Router `POST /bookings` (chỉ CUSTOMER) gọi service.
- **Gợi ý:** `HTTPException` ném giữa chừng làm cả transaction ROLLBACK (nhờ `get_conn`). Bắt `IntegrityError` của `UNIQUE(showtime_id, seat_id)` → 409 như lớp bảo vệ cuối.
- **Xong khi:** hai tab trình duyệt cùng giữ một ghế → một thành công, một nhận 409.
- **Commit (5–6):** `be: kiem tra suat chieu` · `be: khoa ghe for update` · `be: phat hien ghe da giu` · `be: tao booking va tickets` · `be: tinh tong tien` · `be: endpoint POST bookings`.
- **Tham khảo (sau khi tự thử):** `reference/backend/app/services/booking_service.py`.

### W3-B9 · BE · Hết hạn giữ ghế + job nền
- **Làm:** hàm `release_expired(conn, showtime_id=None)`: đơn `PENDING` quá `expires_at` → `EXPIRED` và xóa vé HELD của đơn đó (một câu SQL dùng CTE `UPDATE ... RETURNING` + `DELETE`). Job nền chạy mỗi 30 giây trong `lifespan` của FastAPI.
- **Xong khi:** đặt `expires_at` về quá khứ → ghế được người khác giữ ngay.
- **Commit:** `be: release_expired` · `be: job nen don het han`.

### W3-B10 · BE · Combo, thanh toán, hủy, vé của tôi
- **Làm:** `PUT /bookings/{id}/concessions` (thay danh sách combo, tính lại tổng); `POST /payments/confirm` (khóa đơn `FOR UPDATE`, kiểm tra PENDING và chưa hết hạn, `INSERT payments`, đơn → PAID, vé → BOOKED, **sinh mã QR duy nhất cho từng vé**); `POST /bookings/{id}/cancel`; `GET /bookings/my-tickets`; `GET /bookings/{id}` (khách chỉ xem đơn của mình – trả 404 nếu của người khác).
- **Gợi ý:** QR ngẫu nhiên khó đoán (`gen_random_uuid()` của Postgres hoặc `secrets.token_hex`). Quy tắc nghiệp vụ: `total_amount = Σ giá vé + Σ combo`.
- **Xong khi:** đi hết luồng bằng Swagger; thanh toán 2 lần → 409; user B không thấy đơn user A.
- **Commit:** `be: cap nhat combo` · `be: thanh toan` · `be: sinh ma QR` · `be: huy don` · `be: lich su ve`.

### W3-L8 · LEAD · Test tranh chấp + rollback (rubric)
- **Làm:** `tests/conftest.py` (fixture tạo dữ liệu riêng rồi dọn); `tests/test_concurrency.py`: N thread cùng giữ **1 ghế VIP duy nhất** dùng `threading.Barrier` cho xuất phát cùng lúc → đúng 1 thành công, còn lại 409; `tests/test_rollback.py`: tạo đơn kèm combo không tồn tại → kiểm tra **không còn** bookings/tickets mồ côi.
- **Xong khi:** chạy 10 lần liên tiếp không flaky. Chụp màn hình kết quả cho báo cáo.
- **Commit:** `test: fixture du lieu` · `test: concurrency giu ghe` · `test: rollback transaction`.
- **Tham khảo:** `reference/backend/tests/`.

### W3-L9 · LEAD · Review thẻ W3-B8/B10 cùng Backend
- **Làm:** ngồi đọc từng dòng `create_booking`; thử đánh deadlock (hai đơn chọn ghế theo thứ tự ngược nhau); ghi các câu hỏi vào `docs/VAN_DAP.md`.
- **Commit:** `docs: ghi chu review giu ghe`.

### W3-F7 · FE1 · ⭐ Sơ đồ chọn ghế
- **Làm:** `pages/SeatPicker.jsx`: gọi `api.seats(id)`, nhóm theo `seat_row`, vẽ nút ghế (màu theo loại/trạng thái), chọn tối đa 8 ghế, **polling 5 giây** để cập nhật; nút "Tiếp tục" gọi `POST /bookings` rồi chuyển sang `/checkout/:id`. Chưa đăng nhập → chuyển sang login rồi quay lại.
- **Gợi ý:** `setInterval` trong `useEffect` nhớ `clearInterval`. Khi nhận 409: báo "ghế vừa có người giữ", tải lại sơ đồ, bỏ chọn. Bỏ chọn tự động ghế vừa bị người khác lấy.
- **Xong khi:** mở 2 trình duyệt, một bên giữ ghế → bên kia thấy ghế đổi màu trong ≤ 5 giây.
- **Commit:** `fe: ve luoi ghe` · `fe: chon ghe` · `fe: polling` · `fe: giu ghe va xu ly 409`.

### W3-F8 · FE1 · Combo + thanh toán + đếm ngược
- **Làm:** `pages/Checkout.jsx`: hiện thông tin đơn, danh sách combo (nhập số lượng), tổng tiền, chọn phương thức, nút thanh toán, hủy; **đếm ngược** theo `expires_at` server trả về (không dùng giờ máy làm mốc).
- **Xong khi:** hết giờ → nút bị khóa và báo hết hạn; thanh toán xong chuyển sang "Vé của tôi".
- **Commit:** `fe: hien thi don` · `fe: chon combo` · `fe: dem nguoc` · `fe: thanh toan`.

### W3-F9 · FE1 · Vé của tôi + QR
- **Làm:** `pages/MyTickets.jsx`: danh sách đơn, mỗi vé có QR (thư viện `qrcode.react`, giá trị là `qr_code`), trạng thái "Đã soát/Chưa dùng".
- **Commit:** `fe: danh sach don` · `fe: hien thi QR`.

### W3-F10 · FE2 · Postman cho Luồng 1
- **Làm:** collection Postman (biến `{{base}}`, `{{token}}`): đăng nhập → xem ghế → giữ ghế → combo → thanh toán → vé; thêm ca lỗi (401, 403, 409). Lưu `docs/postman/cinema.postman_collection.json`.
- **Commit:** `test: postman auth` · `test: postman luong dat ve` · `test: postman ca loi`.

---
# TUẦN 4 (7–13/12) – Luồng 2 & 3, báo cáo · mốc M4 (**FEATURE FREEZE 13/12**)

### W4-B11 · BE · Soát vé QR
- **Làm:** `routers/checkin.py`: `POST /checkin/verify` (Staff/Admin): khóa vé theo `qr_code` (`FOR UPDATE OF t`), kiểm tra lần lượt: mã tồn tại (404) → đơn đã PAID (400) → chưa soát (409) → đúng phòng (400) → trong khung giờ cho phép (400) → cập nhật `CHECKED_IN` + `INSERT ticket_checkins` (lưu staff_id, thời điểm). `GET /checkin/lookup?code=&phone=` để tra cứu đơn.
- **Gợi ý:** khung giờ: từ 60 phút trước giờ chiếu đến hết `end_time`; tính bằng `clock_timestamp()` trong SQL. Dùng `CAST(:code AS text) IS NOT NULL` cho tham số tùy chọn.
- **Xong khi:** quét lần 2 → 409; user CUSTOMER gọi → 403.
- **Commit:** `be: tim ve theo qr` · `be: cac dieu kien soat ve` · `be: ghi ticket_checkins` · `be: tra cuu don`.

### W4-B12 · BE · Tạo suất chiếu + kiểm tra trùng lịch (Luồng 3)
- **Làm:** `services/showtime_service.py::create_showtime`: `end_time = start + movie.duration + 15 phút`; khóa phòng (`SELECT ... FOR UPDATE` trên auditorium); tìm suất đè: `start_cũ < end_mới AND end_cũ > start_mới`; có đè → 409 kèm danh sách suất xung đột; còn bắt `IntegrityError` của `EXCLUDE`. Router `POST /admin/showtimes`, `GET /admin/showtimes`, `DELETE` (không xóa suất đã có đơn).
- **Xong khi:** test: suất đè → 409; suất kề sát liền → 201; `end - start = duration + 15'`.
- **Commit:** `be: tinh end_time` · `be: kiem tra trung lich` · `be: endpoint admin showtimes` · `test: trung lich`.

### W4-B13 · BE · Quản lý danh mục (Admin)
- **Làm:** `POST/PUT /admin/movies`, `POST /admin/cinemas`, `POST /admin/auditoriums` (tạo phòng + **sinh sơ đồ ghế** rows×cols trong cùng 1 transaction; hàng cuối COUPLE, ~40% hàng sau VIP).
- **Commit:** `be: crud phim` · `be: tao rap` · `be: tao phong va ghe`.

### W4-B14 · BE · Báo cáo 1: doanh thu & lấp đầy
- **Làm:** `GET /reports/revenue?date_from&date_to&cinema_id&genre` (Admin): trả `summary` (doanh thu vé, doanh thu combo, số vé, % lấp đầy) và `by_movie`.
- **Gợi ý:** tính vé và combo ở **hai CTE riêng** rồi ghép, nếu JOIN chung sẽ nhân đôi dòng. Chỉ tính đơn PAID. Lấp đầy = vé bán / tổng ghế (lấy từ VIEW).
- **Xong khi:** số liệu khớp với `SUM` tay trên DB.
- **Commit:** `be: cte doanh thu ve` · `be: cte doanh thu combo` · `be: ty le lap day` · `be: bo loc`.

### W4-B15 · BE · Báo cáo 2: soát vé & hủy đơn
- **Làm:** `GET /reports/checkin?date&showtime_id`: số vé đã/chưa soát, số đơn hết hạn/hủy, **tỷ lệ hủy**, danh sách vé quá giờ không check-in (`BOOKED` và `end_time < now()`).
- **Commit:** `be: thong ke soat ve` · `be: danh sach no-show`.

### W4-L10 · LEAD · 8 truy vấn nghiệp vụ
- **Làm:** `database/sql/queries.sql` đủ 8 truy vấn của mục 7.1 đề (JOIN/LIMIT, LEFT JOIN trạng thái ghế, top 5 phim theo tháng, HAVING + subquery, NOT EXISTS, CTE doanh thu lũy kế, `DENSE_RANK`, tỷ lệ lấp đầy với `CASE WHEN`). Mỗi truy vấn có comment kỹ thuật dùng. Chạy được trên cả demo lẫn large.
- **Xong khi:** `psql -f queries.sql` chạy không lỗi; mỗi truy vấn trả kết quả hợp lý (đối chiếu bằng tay 1–2 dòng).
- **Commit:** mỗi 2 truy vấn một commit (4 commit).
- **Tham khảo:** `reference/database/sql/queries.sql`.

### W4-F11 · FE2 · Soát vé (nối API thật)
- **Làm:** `StaffCheckin.jsx`: ô nhập/dán mã QR (máy quét USB gõ như bàn phím) → `verifyQr` → hiện kết quả xanh/đỏ kèm lý do; tra cứu đơn theo mã/SĐT.
- **Xong khi:** soát 1 vé thật được tạo từ luồng 1; quét lại báo "đã soát". *(Tùy chọn nếu dư thời gian: quét bằng camera.)*
- **Commit:** `fe: o nhap ma qr` · `fe: ket qua soat ve` · `fe: tra cuu don`.

### W4-F12 · FE2 · Quản lý lịch chiếu (nối API thật)
- **Làm:** `AdminShowtimes.jsx`: form chọn phim/phòng/giờ/giá → tạo; khi 409 hiển thị **suất đang trùng** (đọc `err.detail.conflicts`); bảng suất + nút xóa.
- **Xong khi:** thử tạo suất đè → thấy thông báo rõ ràng.
- **Commit:** `fe: form tao suat` · `fe: bao loi trung lich` · `fe: bang suat chieu`.

### W4-F13 · FE2 · Dashboard – Báo cáo 1
- **Làm:** `AdminDashboard.jsx` phần 1: bộ lọc (khoảng ngày, rạp, thể loại), 4 thẻ số liệu, biểu đồ cột doanh thu theo phim (**Recharts** `BarChart`, xếp chồng vé+combo), bảng chi tiết.
- **Gợi ý:** API trả số dạng chuỗi/Decimal → ép `Number()` trước khi vẽ.
- **Commit:** `fe: bo loc bao cao` · `fe: the so lieu` · `fe: bieu do cot` · `fe: bang chi tiet`.

### W4-F14 · FE2 · Dashboard – Báo cáo 2
- **Làm:** phần 2: số vé đã/chưa soát, đơn hết hạn, tỷ lệ hủy, bảng vé quá giờ không check-in.
- **Commit:** `fe: bao cao soat ve` · `fe: bang no-show`.

### W4-F15 · FE1 · Trang còn thiếu cho khách
- **Làm:** trang chi tiết phim (poster, mô tả), bộ lọc ngày bằng lịch, hiển thị lỗi 401 (hết phiên → về login). Dọn UI luồng 1 sau góp ý của nhóm.
- **Commit:** `fe: chi tiet phim` · `fe: het phien dang nhap` · `fe: chinh giao dien`.

---
# TUẦN 5 (14–20/12) – Dữ liệu lớn, hiệu năng, chất lượng · mốc M5

### W5-L11 · LEAD · Seed dữ liệu LỚN
- **Làm:** `scripts/seed_large.py` sinh bằng `INSERT ... SELECT ... FROM generate_series(...)` (nhanh, ~20 giây): users 15.000, cinemas 20, auditoriums 100, seats 15.000, movies 1.500, showtimes 35.000, bookings 120.000, tickets ≥ 100.000, payments ≥ 100.000.
- **Gợi ý:** ghế không trùng trong một suất (mỗi đơn lấy dải ghế riêng); suất không đè lịch (mỗi phòng cách nhau 6 giờ); dùng **một** hash bcrypt cho mọi user (băm 15.000 lần quá chậm); `setval` lại sequence sau khi chèn id thủ công; `ANALYZE` cuối cùng.
- **Xong khi:** đếm dòng đạt mốc rubric; các ràng buộc không bị vi phạm.
- **Commit:** theo từng bảng (5–6 commit).

### W5-L12 · LEAD · Migration 0003 + đo EXPLAIN ANALYZE
- **Làm:** migration tạo 2 index: `idx_showtimes_movie_time (movie_id, start_time)` và `idx_bookings_user_status (user_id, status, created_at DESC)`. Viết `database/perf/perf_test.sql`: bỏ index → `EXPLAIN (ANALYZE, BUFFERS)` hai truy vấn → tạo index → đo lại. **Chạy trên máy nhóm, chụp kết quả.**
- **Gợi ý:** so sánh `Seq Scan` vs `Index/Bitmap Scan`, `Execution Time`, `shared hit/read`; chạy mỗi truy vấn 2–3 lần lấy lần ổn định.
- **Xong khi:** bảng so sánh trước/sau trong `docs/perf-result.md` + giải thích.
- **Commit:** `db: migration index hieu nang` · `db: script do hieu nang` · `docs: ket qua explain`.

### W5-L13 · LEAD · Thử migration trên DB đã có dữ liệu
- **Làm:** nạp large → `alembic downgrade` một bản → `alembic upgrade head` → đếm lại dòng; thêm một migration nhỏ có dữ liệu thật (ví dụ thêm cột) và ghi lại các bước vào `docs/`.
- **Commit:** `docs: thu migration tren du lieu that`.

### W5-B16 · BE · Test luồng end-to-end qua HTTP
- **Làm:** `tests/test_api_flow.py` bằng `TestClient`: đăng nhập → giữ ghế (người 2 nhận 409) → combo → thanh toán → `my-tickets` → soát vé (customer 403, chưa tới giờ 400, đúng giờ 200, lần 2 409) → báo cáo; kiểm tra quyền riêng tư (user B thấy 404 đơn user A).
- **Commit:** mỗi cụm kịch bản một commit.

### W5-B17 · BE · Chuẩn hóa lỗi + tối ưu truy vấn chậm
- **Làm:** rà soát mã lỗi/thông điệp thống nhất; chạy `EXPLAIN` các truy vấn báo cáo trên large, sửa cái chậm (>500 ms); kiểm tra không có SQL nối chuỗi từ input người dùng.
- **Commit:** `be: thong nhat loi` · `be: toi uu bao cao`.

### W5-F16 · FE1 + FE2 · Bug bash, trải nghiệm lỗi
- **Làm:** loading/rỗng/lỗi cho mọi trang; thông báo thân thiện cho 401/403/409; responsive điện thoại cho sơ đồ ghế và trang vé. Mỗi người tự chạy checklist trang của mình, ghi lỗi thành Issue rồi tự sửa.
- **Commit:** mỗi lỗi sửa một commit (`fe: sua ...`).

### W5-F17 · FE2 · Hoàn thiện Postman + checklist kiểm thử
- **Làm:** thêm Postman cho luồng 2, 3, báo cáo, ca phân quyền; `docs/TEST_CHECKLIST.md` các bước thử tay cả 3 vai trò.
- **Commit:** `test: postman soat ve` · `test: postman admin` · `docs: checklist kiem thu`.

---
# TUẦN 6 (21–27/12) – Triển khai 3 VM, backup/restore, release · mốc M6

### W6-L14 · LEAD · Dựng 3 VM và triển khai
- **Làm:** theo `deploy/README.md`: VM3 → VM2 → VM1, tạo admin thật bằng script (`scripts/create_admin.py`: nhận email + mật khẩu, `INSERT ... ON CONFLICT DO UPDATE`), nạp demo.
- **Xong khi:** từ máy ngoài mở được web, đăng nhập, đặt vé; `curl http://IP_VM1/api/v1/health` ra `connected`.
- **Commit:** `deploy: chinh sua cho vm that` · `be: script tao admin` · `docs: ghi chu trien khai`.

### W6-L15 · LEAD · Tường lửa và kiểm tra cô lập
- **Làm:** áp `deploy/firewall.md`; chứng minh: từ ngoài không nối được cổng 5432 và 8000, VM1 nối được VM2, chỉ VM2 nối được VM3. Chụp màn hình các lệnh `nc`/`curl` làm bằng chứng.
- **Commit:** `docs: ket qua kiem tra firewall`.

### W6-L16 · LEAD · Backup / Restore
- **Làm:** viết `database/backup/backup.sh` (`pg_dump -Fc`, giữ 14 bản) và `restore_test.sh` (restore vào DB mới `cinema_restore_test`, so sánh `count(*)` từng bảng); đặt cron 02:00 trên VM3.
- **Gợi ý:** chạy qua `docker exec <container_db> pg_dump ...` ghi vào thư mục mount `/backup`.
- **Xong khi:** bảng đối chiếu số dòng khớp 100%; chụp kết quả.
- **Commit:** `db: script backup` · `db: script restore thu` · `docs: ket qua backup restore`.

### W6-B18 · BE · Hỗ trợ lỗi môi trường thật + tài liệu API
- **Làm:** sửa lỗi phát sinh trên VM (CORS, timeout, biến môi trường); rà `docs/API.md` khớp code thật; kịch bản demo 3 luồng (`docs/DEMO_SCRIPT.md`).
- **Commit:** theo từng sửa lỗi.

### W6-F18 · FE1 + FE2 · Kiểm thử trên bản triển khai + slide
- **Làm:** thử toàn bộ luồng trên VM thật; chia nhau slide (kiến trúc 3 VM, ERD, 3 luồng, transaction/concurrency, hiệu năng, backup); quay video demo dự phòng.
- **Commit:** `docs: slide ...` (slide có thể để Drive, commit file PDF/ghi chú).

### Tuần đệm (28–31/12) · **Freeze `main` ngày 28/12**
- Chỉ sửa lỗi. Lead gắn tag `v1.0`. Cả nhóm chạy lại checklist rubric (`KE_HOACH.md` §4) và **tập vấn đáp** bằng `docs/VAN_DAP.md`.

---
# Nhóm 3 người: gộp thẻ như thế nào
- `FE1+FE2` do một bạn đảm nhận: làm hết thẻ `F*` của FE1 trước từng tuần rồi mới sang thẻ FE2; nếu trễ, bỏ theo thứ tự: camera QR → thẻ W4-F14 (báo cáo 2 có thể demo bằng Swagger) → W5-F17.
- Postman (W3-F10, W5-F17) chuyển cho `BE`; `W5-F16` chia đôi theo trang.
