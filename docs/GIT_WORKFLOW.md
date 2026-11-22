# Quy trình Git (Lead quản lý repo)

**Nhánh:** `main` (luôn chạy được, bị khóa push trực tiếp) ← `feature/<vai>-<việc>` (vd `feature/fe1-seat-picker`, `feature/be-checkin`). Một nhánh = một việc nhỏ, sống ≤ 3 ngày.

**Cài đặt GitHub (Lead làm 1 lần):** Settings → Branches → rule cho `main`: *Require a pull request before merging* (≥1 approval), *Require status checks* (khi đã có CI), cấm force-push. Thêm mọi thành viên làm Collaborator.

**Hằng ngày**
```bash
git checkout main && git pull
git checkout -b feature/be-checkin
# ... code, chạy pytest/npm run build ...
git add -A && git commit -m "checkin: chan quet trung ve"
git push -u origin feature/be-checkin      # mở Pull Request trên GitHub
```
**Pull Request:** tiêu đề ngắn, mô tả "làm gì – test thế nào – ảnh chụp nếu có UI"; liên kết issue. Lead review (logic DB/transaction thì Backend review chéo), dùng **Squash and merge**. Mở PR sớm (Draft) nếu cần góp ý.

**Quy ước**
- Commit: câu ngắn, thể mệnh lệnh, nói rõ phạm vi (`be:`, `fe:`, `db:`, `deploy:`).
- Không commit `.env`, `node_modules`, file `.dump` (đã có trong `.gitignore`). Bí mật đã lỡ commit = coi như lộ, đổi ngay.
- Mỗi người chỉ sửa thư mục mình sở hữu (xem `KE_HOACH.md` §1); cần sửa chỗ người khác → nhờ họ hoặc mở PR có tag họ.
- **Migration Alembic:** chỉ tạo khi cần đổi schema, đặt tên rõ, kèm `downgrade()`; báo Lead trước. Hai migration cùng lúc → Lead nối lại `down_revision`.
- Trước khi mở PR: `git pull --rebase origin main`, `cd backend && pytest -q`, `cd frontend && npm run build`.
- Release: Lead gắn tag `v0.x` mỗi cuối tuần sau buổi demo, `v1.0` ngày 27/12.

**Board việc:** dùng GitHub Projects (cột *Todo / Doing / Review / Done*); mỗi mốc M1–M6 là một Milestone.
