# Hướng dẫn chạy thử giao diện Cinema Star

Sử dụng nhánh feature/fe-ui-polish.

Chỉ chạy các script trên database local hoặc database thử nghiệm riêng đã có dữ liệu seed gốc.

## 1. Kiểm tra dữ liệu phim

docker compose exec -T backend python - --preview < scripts/fe-ui-demo/cinema-demo-movies-local.py

## 2. Cập nhật tên phim và poster

docker compose exec -T backend python - --apply < scripts/fe-ui-demo/cinema-demo-movies-local.py

## 3. Tạo suất chiếu thử nghiệm

docker compose exec -T backend python - --apply < scripts/fe-ui-demo/cinema-demo-showtimes.py

## 4. Chạy frontend

cd frontend
npm ci
npm run dev

Lưu ý:
- Không reset database.
- Không thay đổi logic backend.
- Giữ nguyên thời lượng xếp lịch trong dữ liệu seed.
- Không chạy script trên database dùng chung.
