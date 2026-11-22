# 🎬 Cinema Ticket Booking & Management System

Đồ án cuối kỳ – Cơ sở dữ liệu Web & Hệ thống thông tin. **React + FastAPI + PostgreSQL 16**, Docker, triển khai 3 VM.

> **Repo này là KHUNG BAN ĐẦU:** có hạ tầng và đường kết nối giữa 3 lớp, **chưa có code nghiệp vụ**. Cả nhóm tự viết phần còn lại theo [docs/TASKS.md](docs/TASKS.md), commit đều từng ngày.

```
 Trình duyệt ──HTTP──▶ [VM1] Nginx + React ──/api/*──▶ [VM2] FastAPI ──SQL──▶ [VM3] PostgreSQL 16
                       (cổng 80, public)     proxy       (cổng 8000, chỉ VM1)    (cổng 5432, chỉ VM2)
```

## Có gì trong khung
| Đường dẫn | Nội dung |
|---|---|
| `docker-compose.yml` | Chạy cả 3 thành phần trên 1 máy để dev (mỗi service = 1 "VM") |
| `deploy/` | compose riêng cho VM1/VM2/VM3 + `firewall.md` |
| `backend/` | FastAPI tối thiểu (`/api/v1/health`), `core/config.py` (đọc `.env`), `db.py` (nối PostgreSQL, 1 request = 1 transaction), Alembic đã cấu hình (chưa có migration), Dockerfile + entrypoint tự chạy migration |
| `frontend/` | Vite + React tối thiểu: trang tạm gọi `/api/v1/health`; `vite.config.js` (proxy dev), `nginx.conf.template` (proxy prod), Dockerfile 2 giai đoạn |
| `docs/` | Kế hoạch, thẻ việc `TASKS.md`, ôn vấn đáp `VAN_DAP.md`, API contract, quy trình Git |
| `database/` | `README.md` hướng dẫn setup DB; thư mục `sql/`, `perf/`, `backup/` để Lead bổ sung |

## Cách 3 lớp nối với nhau (cần hiểu để bảo vệ)
1. **Trình duyệt chỉ gọi đường dẫn tương đối `/api/v1/...`.** Dev: Vite proxy → `localhost:8000` (`frontend/vite.config.js`). Prod: Nginx ở VM1 → `http://${BACKEND_HOST}:8000` (`frontend/nginx.conf.template`). Frontend không bao giờ nối DB.
2. **Backend nối DB qua một biến `DATABASE_URL`** (`backend/app/core/config.py` → `backend/app/db.py`). Chỉ đổi host: `db` (compose) → IP VM3 (3 VM).
3. **Phân quyền ở backend** (JWT + role) – nhóm tự viết ở thẻ W2-B3.

## Chạy khung lần đầu (cần Docker)
```bash
cp .env.example .env     # đổi mật khẩu: POSTGRES_PASSWORD và đoạn mật khẩu trong DATABASE_URL phải KHỚP nhau
docker compose up --build -d
# Mở http://localhost:8080  → thấy "backend: ok, database: connected" = cả 3 lớp đã thông
# Swagger: http://localhost:8000/docs
```

## Dev hằng ngày (hot reload)
```bash
docker compose up -d db
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && cp .env.example .env     # .env trỏ localhost:5432 (sửa mật khẩu cho khớp)
uvicorn app.main:app --reload                                # http://localhost:8000/docs
cd ../frontend && npm install && npm run dev                 # http://localhost:5173
```

## Bắt đầu từ đâu
1. Lead: thẻ **W1-L1** trong `docs/TASKS.md` (tạo repo GitHub, commit khung này, mời thành viên).
2. Mọi người: đọc `docs/KE_HOACH.md` và `docs/GIT_WORKFLOW.md`, nhận thẻ việc theo vai.
