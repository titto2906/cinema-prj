# Triển khai 3 VM (Docker)

| VM | Vai trò | Thư mục | Cổng | Ai được nối vào |
|---|---|---|---|---|
| VM3 | PostgreSQL + volume `/srv/cinema/pgdata` + backup | `deploy/vm3-database` | 5432 | chỉ VM2 |
| VM2 | FastAPI | `deploy/vm2-backend` | 8000 | chỉ VM1 |
| VM1 | Nginx + React | `deploy/vm1-frontend` | 80 | Internet |

**Thứ tự bật: VM3 → VM2 → VM1.** Mỗi VM cần Docker + docker compose plugin và clone repo này.

```bash
# VM3
sudo mkdir -p /srv/cinema/{pgdata,backup} && cd deploy/vm3-database
cp .env.example .env && nano .env          # POSTGRES_PASSWORD, DB_BIND_IP=<IP nội bộ VM3>
docker compose up -d

# VM2  (test trước: nc -zv <IP VM3> 5432)
cd deploy/vm2-backend && cp .env.example .env && nano .env   # DATABASE_URL trỏ IP VM3, JWT_SECRET mới, BACKEND_BIND_IP
docker compose up -d --build               # entrypoint tự chạy alembic upgrade head
docker compose exec backend python -m scripts.create_admin admin@yourdomain.vn 'MatKhauManh!'
docker compose exec backend python -m scripts.seed_demo     # (tùy chọn) dữ liệu demo

# VM1
cd deploy/vm1-frontend && cp .env.example .env && nano .env  # BACKEND_HOST=<IP nội bộ VM2>
docker compose up -d --build
```
Sau đó cấu hình tường lửa theo [firewall.md](firewall.md) và chạy phần "Kiểm tra kết nối" ở cuối file đó.

**Triển khai bản mới:** `git pull && docker compose up -d --build` trên VM tương ứng (migration tự chạy ở VM2).
**Không có 3 VM thật?** Dùng 3 máy ảo VirtualBox/Multipass/cloud free-tier, hoặc 3 container trên 1 máy với 3 compose riêng + network riêng (kém thuyết phục hơn khi bảo vệ).

> ⚠️ Các Dockerfile/compose chưa được build thử trong môi trường soạn repo (không có Docker daemon); cú pháp compose đã được `docker compose config` kiểm tra. Lead chạy `docker compose up --build` ngay Tuần 1 và sửa nếu có lỗi.
