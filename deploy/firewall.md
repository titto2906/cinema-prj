# Tường lửa giữa 3 VM (ufw)

Nguyên tắc: **Internet → VM1 → VM2 → VM3**, mỗi mắt xích chỉ nhận kết nối từ mắt xích đứng trước.
(Giả sử VM1=10.0.0.11, VM2=10.0.0.12, VM3=10.0.0.13 – thay bằng IP thật của nhóm.)

```bash
# ---- VM1 (Frontend) ----
sudo ufw default deny incoming && sudo ufw allow OpenSSH
sudo ufw allow 80/tcp            # (và 443 nếu có HTTPS)
sudo ufw enable

# ---- VM2 (Backend) ----
sudo ufw default deny incoming && sudo ufw allow OpenSSH
sudo ufw allow from 10.0.0.11 to any port 8000 proto tcp     # chỉ VM1 gọi được API
sudo ufw enable

# ---- VM3 (Database) ----
sudo ufw default deny incoming && sudo ufw allow OpenSSH
sudo ufw allow from 10.0.0.12 to any port 5432 proto tcp     # chỉ VM2 nối được PostgreSQL
sudo ufw enable
```

> Lưu ý: Docker tự thêm luật iptables và có thể "đi vòng" qua ufw đối với cổng đã publish.
> Vì vậy compose đã bind cổng vào IP nội bộ (`${DB_BIND_IP}:5432`) thay vì `0.0.0.0`; giữ nguyên cách này.

## Kiểm tra kết nối
```bash
# từ VM2:  nối được DB?            nc -zv 10.0.0.13 5432
# từ VM1:  nối được backend?       curl http://10.0.0.12:8000/api/v1/health
# từ ngoài: curl http://IP_PUBLIC_VM1/api/v1/health   -> {"status":"ok","database":"connected"}
# từ ngoài: nc -zv IP_VM3 5432  -> phải TIMEOUT/REFUSED (DB không public)
```
