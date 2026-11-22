# Kế hoạch thực hiện: 16/11/2026 → 31/12/2026

> Mốc: hôm nay là Thứ Ba 17/11. Còn ~6,5 tuần = 6 tuần làm việc theo đề xuất + 1 tuần đệm cuối năm.
> **Repo này đã dựng sẵn khung chạy được** (xem mục 6), nên Tuần 1 không phải làm từ con số 0 – nhưng **cả nhóm phải đọc hiểu code trước khi dùng**, vì khi bảo vệ giảng viên sẽ hỏi từng người.

## 1. Phân vai

### Phương án 4 người (1 Lead + 1 Backend + 2 Frontend)
| Vai | Trách nhiệm chính | Sở hữu thư mục |
|---|---|---|
| **Lead** (DB + DevOps + quản lý repo) | ERD & schema, Alembic, seed demo/large, index + EXPLAIN, Docker/3 VM, backup/restore, tường lửa, **review & merge mọi PR**, tag release | `database/`, `backend/alembic/`, `backend/scripts/`, `deploy/`, `docker-compose.yml` |
| **Backend** | Toàn bộ API, nghiệp vụ giữ ghế/thanh toán/soát vé/lịch chiếu/báo cáo, phân quyền, test pytest | `backend/app/`, `backend/tests/` |
| **FE1** (luồng khách) | Login/Register, Home, lịch chiếu, **sơ đồ ghế**, Checkout (combo + đếm ngược), Vé & QR | `frontend/src/pages/{Login,Register,Home,MovieShowtimes,SeatPicker,Checkout,MyTickets}.jsx` |
| **FE2** (admin/staff + QA) | Staff soát vé, Admin lịch chiếu, **Dashboard 2 báo cáo**, bộ Postman, kiểm thử UI, tài liệu/slide | `frontend/src/pages/{StaffCheckin,AdminShowtimes,AdminDashboard}.jsx`, `docs/` |

### Phương án 3 người (Lead + Backend + 1 Frontend)
- FE1 làm toàn bộ trang; **thứ tự ưu tiên**: luồng khách → soát vé → Dashboard → trang Admin lịch chiếu (có thể tạm demo bằng Swagger `/docs`).
- Lead nhận thêm Postman + tài liệu; Backend nhận thêm viết slide phần API/transaction.
- Cắt nếu thiếu thời gian: camera quét QR (giữ ô nhập mã), biểu đồ phụ ở Dashboard, bán vé tại quầy.

> Lead là điểm nghẽn (DB + deploy + merge). Quy tắc giảm tải: PR nhỏ (<400 dòng), mỗi PR có mô tả "làm gì / test thế nào", Lead review trong ngày; Backend được review chéo PR của Lead về logic SQL.

## 2. Lịch theo tuần

| Tuần | Ngày | Mục tiêu (Definition of Done) | Lead | Backend | Frontend |
|---|---|---|---|---|---|
| **1** | 16–22/11 | **M1 – Nền tảng**: mọi người chạy được `docker compose up` + đăng nhập demo; chốt phạm vi & API contract | Tạo repo GitHub, bảo vệ nhánh `main`, chạy thử compose (sửa lỗi Docker), chốt ERD (vẽ lại bằng dbdiagram/draw.io khớp schema), giải quyết "Quyết định cần chốt" (mục 5) | Đọc hết `backend/app`, chạy Swagger, chạy pytest; review API contract `docs/API.md` | Đọc `src/`, **vẽ wireframe** 8 trang (Figma/giấy), chốt luồng; dựng layout/style chung |
| **2** | 23–29/11 | **M2 – API cơ bản + trang xem phim**: auth, danh mục, lịch chiếu chạy qua UI thật | Seed demo đủ số liệu đề xuất, thêm dữ liệu thật hơn (tên phim, poster), CI GitHub Actions (pytest + build FE) | Hoàn thiện auth/catalog, phân trang, validate đầu vào, thêm test | Login/Register, Home, MovieShowtimes hoàn chỉnh, xử lý lỗi/loading |
| **3** | 30/11–6/12 | **M3 – Luồng 1 end-to-end**: chọn ghế → giữ 5' → combo → thanh toán → QR | Review kỹ `create_booking` (FOR UPDATE), thử 2 trình duyệt cùng giữ 1 ghế | Hoàn thiện giữ ghế/hủy/hết hạn/thanh toán + test; sửa theo review | SeatPicker (polling 5s), Checkout đếm ngược, MyTickets + QR |
| **4** | 7–13/12 | **M4 – Đủ tính năng (FEATURE FREEZE 13/12)**: luồng 2 & 3, phân quyền, 2 báo cáo | Kiểm thử phân quyền chéo vai trò, chuẩn bị script đo hiệu năng | Luồng soát vé, tạo suất chiếu + trùng lịch, API báo cáo | Staff soát vé, Admin lịch chiếu, Dashboard 2 báo cáo (biểu đồ + bảng + bộ lọc) |
| **5** | 14–20/12 | **M5 – Dữ liệu lớn & chất lượng**: Large data, EXPLAIN trước/sau, concurrency test, 8 truy vấn | `seed_large`, chạy `perf_test.sql` **trên máy nhóm**, chụp kết quả; thử migration trên DB có dữ liệu | Test concurrency/rollback chạy ổn định, tối ưu truy vấn chậm của báo cáo | Sửa lỗi UI, responsive, bắt lỗi 401/403/409 thân thiện; bộ Postman |
| **6** | 21–27/12 | **M6 – Triển khai 3 VM + Backup/Restore + Release** | Dựng 3 VM, tường lửa, backup cron, `restore_test.sh`, tag `v1.0` | Hỗ trợ sửa lỗi môi trường thật, `create_admin` | Build prod qua Nginx, kiểm thử trên VM thật, hoàn thiện tài liệu |
| **Đệm** | 28–31/12 | Chỉ sửa lỗi, tập bảo vệ, nộp bài | Freeze `main` 28/12; chạy lại toàn bộ checklist rubric | Demo script (kịch bản 3 luồng) | Slide, quay video dự phòng |

**Cuối mỗi tuần (Chủ nhật tối):** 30 phút họp nhóm – demo cái đã chạy, cập nhật board, chốt việc tuần sau. Mỗi tuần chỉ tính "xong" khi **đã merge vào `main` và chạy được từ `docker compose up`**.

## 3. Rủi ro chính & cách giảm
| Rủi ro | Giảm thiểu |
|---|---|
| Chọn trùng ghế / race condition (điểm ăn tiền của đề) | Logic đã có (`FOR UPDATE` + UNIQUE(showtime_id, seat_id)) và test thread thật; **cả nhóm phải giải thích được**; demo bằng 2 trình duyệt |
| Docker/3 VM trễ vì lỗi môi trường | Lead chạy compose ngay Tuần 1; dựng VM thử từ Tuần 4, không đợi Tuần 6 |
| Lead quá tải | PR nhỏ, review trong ngày, cắt tính năng theo mục 1 |
| Xung đột merge / migration | Mỗi người 1 thư mục sở hữu; migration chỉ Lead merge (xem `GIT_WORKFLOW.md`) |
| Demo thất bại do dữ liệu cũ (suất chiếu đã qua) | Chạy lại `seed_demo` sáng hôm bảo vệ; quay video dự phòng |
| Hiểu code kém vì scaffold dựng sẵn | Tuần 1 mỗi người trình bày 10' phần mình sở hữu; sửa/ thêm ít nhất 1 tính năng thật trong phần đó |

## 4. Bản đồ rubric → nơi làm (các file này do nhóm tự tạo theo TASKS.md)
| Tiêu chí | Ở đâu trong repo |
|---|---|
| 12 bảng + ràng buộc, ERD khớp schema | `backend/alembic/versions/0001_*.py` (+ ERD nhóm vẽ) |
| 3 luồng end-to-end | Luồng 1 `routers/bookings.py`+`services/booking_service.py`; Luồng 2 `routers/checkin.py`; Luồng 3 `services/showtime_service.py` |
| ≥100k dòng | `scripts/seed_large.py` |
| 8 truy vấn + VIEW + 2 báo cáo UI | `database/sql/queries.sql`, migration `0002`, `AdminDashboard.jsx` |
| Transaction + Rollback test, Concurrency test | `tests/test_rollback.py`, `tests/test_concurrency.py` |
| 2 index + EXPLAIN trước/sau | migration `0003`, `database/perf/perf_test.sql` |
| Migration trên DB có dữ liệu, Backup/Restore | `database/README.md` §2, §6; `database/backup/*.sh` |
| 3 VM Docker | `deploy/` |
| bcrypt, JWT, `.env` | `core/security.py`, `.env.example`, `.gitignore` |

## 5. Quyết định cần chốt trong Tuần 1 (khác/bổ sung so với đề xuất gốc)
Repo đã chọn mặc định như sau; nhóm đọc và đồng ý (hoặc đổi) rồi **cập nhật ERD cho khớp**:
1. **`tickets.showtime_id` (thêm cột)** + `UNIQUE(showtime_id, seat_id)` – chốt chặn cuối ở tầng DB chống bán trùng ghế; làm view & truy vấn nhanh hơn. Vé hết hạn/hủy bị **xóa** (ghế → AVAILABLE) nên bảng chỉ còn trạng thái HELD/BOOKED/CHECKED_IN như đề.
2. **`movies.genre` (thêm cột)** – đề có bộ lọc "Thể loại phim" ở Báo cáo 1 nhưng bảng `movies` chưa có cột này.
3. **`ticket_checkins.ticket_id UNIQUE`** – mỗi vé chỉ soát 1 lần ở mức DB. Thêm `showtimes` `EXCLUDE` constraint chống đè lịch phòng (ngoài kiểm tra trong code).
4. **Bảng giá**: hệ số ghế (1.0/1.5/2.0) và khung giờ (sớm 0.8 / chiều 1.0 / tối 1.2 / cuối tuần & lễ 1.3) nằm trong `core/pricing.py`. Đề nói Admin "cấu hình bảng giá" nhưng chỉ có 12 bảng → nếu muốn chỉnh trên UI thì thêm bảng `price_rules` (bảng thứ 13, cần xin ý kiến giảng viên).
5. **Số dòng Large data**: `tickets` ≈ 270.000 và `payments` ≈ 114.000 (đề ghi 300.000/120.000) vì chỉ đơn PAID có vé, đơn hết hạn/hủy không có vé. Vẫn vượt mốc 100.000 của rubric.
6. **Demo dataset**: mặc định 10 ghế/phòng (đúng 200 ghế) – quá nhỏ để thử UI; dùng `--rows 8 --cols 10` khi dev.
7. **"Real-time"**: bản đầu dùng polling 5 giây; muốn đẹp hơn thì nâng lên WebSocket/SSE (việc tùy chọn Tuần 5).
8. **Thanh toán** là giả lập (luôn thành công); **bán vé tại quầy** của Staff chưa làm (đề có nhắc) – xếp ưu tiên thấp, làm nếu dư thời gian.

## 6. Khung ban đầu có gì / chưa có gì
**Có sẵn (đã chạy thử):** `docker compose`, Dockerfile backend/frontend, Alembic cấu hình, endpoint `/api/v1/health` đi qua cả 3 lớp (trình duyệt → Vite/Nginx proxy → FastAPI → PostgreSQL), cấu hình `.env`, compose cho 3 VM, tài liệu.
**Chưa có – nhóm tự làm theo `docs/TASKS.md`:** toàn bộ migration/schema, seed, API nghiệp vụ, các trang React, test, truy vấn SQL, đo hiệu năng, backup/restore script, triển khai VM thật, ERD, slide.
**Lưu ý:** Dockerfile/compose chưa được build thử trong môi trường soạn (không có Docker daemon) – Lead chạy ở thẻ W1-L2 và sửa nếu lỗi.
