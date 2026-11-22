# Ôn vấn đáp – tự trả lời được trước ngày bảo vệ

Mỗi người đọc phần **vai của mình** và phần chung, tự nói to câu trả lời (không nhìn), rồi mở code chỉ đúng dòng liên quan. Dưới đây chỉ là **ý chính**; hãy kiểm chứng trên code của nhóm.

## Chung (ai cũng phải biết)
1. **Ba lớp nối nhau thế nào?** Trình duyệt chỉ gọi `/api/v1/...`; dev nhờ Vite proxy, prod nhờ Nginx (VM1) chuyển sang backend (VM2); backend nối PostgreSQL (VM3) bằng `DATABASE_URL`. Frontend không chạm DB → DB không cần mở public.
2. **Tại sao DB không public?** Giảm bề mặt tấn công; tường lửa chỉ cho VM2 vào cổng 5432.
3. **Ba luồng nghiệp vụ là gì, mỗi luồng ghi vào bảng nào?** (đặt vé: bookings/tickets/booking_concessions/payments; soát vé: tickets/ticket_checkins; tạo lịch: showtimes).
4. **Vai trò và quyền?** Ở đâu kiểm tra? (backend, `require_roles`; frontend chỉ ẩn menu).
5. **Chỉ ra một chỗ chống SQL injection.** Tham số ràng buộc `:name` của `text()`, không nối chuỗi.

## LEAD / Database
1. **Ghế bị bán trùng được ngăn bằng mấy lớp?** (a) khóa `FOR UPDATE` các dòng ghế, (b) kiểm tra ghế đã có vé trong transaction, (c) `UNIQUE(showtime_id, seat_id)` ở DB.
2. **`SELECT ... FOR UPDATE` làm gì?** Khóa dòng đến hết transaction; người đến sau phải chờ rồi đọc lại dữ liệu mới → thấy ghế đã bị giữ → 409. Vì sao `ORDER BY id`? Mọi transaction khóa cùng thứ tự → không deadlock.
3. **Vì sao thêm `showtime_id` vào `tickets`?** Để ràng buộc UNIQUE theo (suất, ghế) và truy vấn nhanh; nếu không phải qua bookings.
4. **`EXCLUDE USING gist` là gì?** Ràng buộc loại trừ: hai khoảng thời gian cùng phòng không được giao nhau (`&&`); cần `btree_gist` để dùng `=` trong gist. Lý do cần cả kiểm tra trong code lẫn ở DB?
5. **Index `(movie_id, start_time)` và `(user_id, status, created_at DESC)` giúp gì? Vì sao thứ tự cột như vậy?** Đẳng thức đứng trước, cột sắp xếp đứng sau để bỏ bước sort; đọc kết quả EXPLAIN của nhóm (Seq Scan → Index Scan, buffers giảm).
6. **VIEW dùng để làm gì, vì sao tính held theo `expires_at`?** Số ghế đúng ngay cả khi job dọn chưa chạy.
7. **Alembic: vì sao không sửa DB bằng tay? "multiple heads" là gì?**
8. **Backup/Restore:** `pg_dump -Fc` vs `pg_restore`; nhóm kiểm tra thành công bằng cách nào (đối chiếu số dòng)? Backup nằm cùng đĩa có đủ không?

## BE
1. **Giải thích từng bước `create_booking` và vì sao nằm trong một transaction.**
2. **`get_conn` rollback ra sao khi ném `HTTPException`?** Context manager `engine.begin()` thấy exception → ROLLBACK; không có exception → COMMIT.
3. **Test concurrency của nhóm chứng minh điều gì? Vì sao dùng `Barrier`?** Cho các thread bắt đầu cùng lúc để tạo tranh chấp thật.
4. **Test rollback kiểm tra gì?** Lỗi ở bước combo sau khi đã chèn bookings/tickets → không còn bản ghi mồ côi.
5. **JWT hoạt động ra sao? Có gì trong token, hết hạn ở đâu, lưu secret ở đâu?** bcrypt khác băm thường chỗ nào (salt, chậm có chủ đích)?
6. **Quy tắc `total_amount`?** Tổng vé + tổng combo; tính lại ở đâu, vì sao tính lại trước khi thanh toán?
7. **Quyền riêng tư:** vì sao trả 404 thay vì 403 khi xem đơn người khác?
8. **Giữ ghế hết 5 phút xử lý thế nào?** Job nền + giải phóng lười (lazy) ngay khi có người đặt.
9. **Báo cáo doanh thu dùng 2 CTE vì sao?** Tránh nhân đôi dòng khi JOIN vé với combo.

## FE1
1. **Sơ đồ ghế cập nhật "real-time" bằng gì? Nhược điểm? Cách nâng cấp?** Polling 5s; tốn request; WebSocket/SSE.
2. **Khi nhận 409 thì UI làm gì?**
3. **Đếm ngược dùng mốc nào, vì sao không dùng giờ trình duyệt?** `expires_at` của server (đồng hồ máy khách có thể lệch).
4. **Token lưu ở đâu, rủi ro gì?** localStorage → XSS; ưu/nhược so với cookie HttpOnly.
5. **Vì sao gọi `/api/v1` tương đối?** Cùng origin, không cần CORS, dev/prod giống nhau.
6. **QR sinh thế nào, ai kiểm tra tính hợp lệ?** Frontend chỉ vẽ chuỗi; backend xác thực.

## FE2
1. **Soát vé: quét lần 2 xử lý ở đâu?** Backend (409), UI chỉ hiển thị.
2. **Khi tạo suất trùng lịch, UI lấy thông tin xung đột từ đâu?** `detail.conflicts` trong body 409.
3. **Số liệu Dashboard lấy từ đâu? Bộ lọc truyền thế nào?** `/reports/*` với query string.
4. **Vì sao ẩn menu không đủ để bảo mật?** Có thể gọi API trực tiếp; backend mới là chốt.
5. **Postman test của nhóm gồm những ca nào? Có ca phân quyền không?**
