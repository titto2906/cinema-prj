# API contract (`/api/v1`) – Swagger đầy đủ tại `http://localhost:8000/docs`

Lỗi trả dạng `{"detail": "..."}` (409 có thể kèm `{"message","seat_ids"|"conflicts"}`). Mã: 400 sai nghiệp vụ · 401 chưa đăng nhập · 403 sai quyền · 404 không thấy · 409 xung đột (ghế đã giữ, trùng lịch, vé đã soát).

| Method & Path | Quyền | Mô tả |
|---|---|---|
| `POST /auth/register` | Public | `{full_name,email,phone?,password}` → tạo CUSTOMER |
| `POST /auth/login` | Public | `{email,password}` → `{access_token,user}` |
| `GET /auth/me` | Đăng nhập | Thông tin tài khoản |
| `GET /movies?status=now\|upcoming\|all&q=&limit=&offset=` | Public | Danh sách phim |
| `GET /movies/{id}` · `GET /cinemas` · `GET /concessions` | Public | Chi tiết phim / rạp / combo |
| `GET /showtimes?movie_id=&cinema_id=&date=YYYY-MM-DD&limit=&offset=` | Public | Suất chiếu (kèm số ghế trống từ VIEW) |
| `GET /showtimes/{id}` | Public | Chi tiết suất + số ghế trống/đã bán/đang giữ |
| `GET /showtimes/{id}/seats` | Public | Sơ đồ ghế `AVAILABLE/HELD/BOOKED` (frontend poll 5s) |
| `POST /bookings` | Customer | `{showtime_id, seat_ids[≤8], concessions?[]}` → tạo đơn PENDING, giữ ghế 300s. **409** nếu ghế đã bị giữ |
| `PUT /bookings/{id}/concessions` | Customer (chủ đơn) | Thay danh sách combo, tính lại tổng |
| `POST /bookings/{id}/cancel` | Customer (chủ đơn) | Hủy đơn PENDING, nhả ghế |
| `GET /bookings/{id}` | Đăng nhập | Chi tiết đơn (khách chỉ thấy đơn của mình) |
| `GET /bookings/my-tickets` | Customer | Lịch sử đơn + vé + mã QR của chính mình |
| `POST /payments/confirm` | Customer (chủ đơn) | `{booking_id,payment_method}` → đơn PAID, vé BOOKED, sinh QR |
| `POST /checkin/verify` | Staff/Admin | `{qr_code, auditorium_id?}` → soát vé (404 sai mã · 409 đã soát · 400 sai phòng/giờ) |
| `GET /checkin/lookup?code=&phone=` | Staff/Admin | Tra cứu đơn |
| `POST /admin/showtimes` | Admin | `{movie_id,auditorium_id,start_time,base_price}` → tự tính `end_time=start+thời lượng+15'`; **409** nếu đè lịch |
| `GET/DELETE /admin/showtimes` | Admin | Liệt kê / xóa (không xóa được nếu đã có đơn) |
| `POST /admin/movies` · `PUT /admin/movies/{id}` · `POST /admin/cinemas` · `POST /admin/auditoriums` | Admin | Quản lý danh mục; tạo phòng tự sinh sơ đồ ghế `rows x cols` |
| `GET /reports/revenue?date_from=&date_to=&cinema_id=&genre=` | Admin | Báo cáo 1: doanh thu vé/combo, số vé, tỷ lệ lấp đầy, theo phim |
| `GET /reports/checkin?date=&showtime_id=` | Admin | Báo cáo 2: vé không check-in, đơn hết hạn/hủy |
| `GET /health` | Public | Kiểm tra backend + kết nối DB |

**Quy tắc thay đổi contract:** sửa file này trong cùng PR với code, báo FE trước khi merge.
