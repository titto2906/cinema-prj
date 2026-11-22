#!/bin/sh
set -e
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "[entrypoint] Chạy Alembic migration..."
  # DB có thể chưa sẵn sàng (VM3 khởi động chậm) -> thử lại tối đa ~60s
  for i in $(seq 1 30); do
    alembic upgrade head && break
    echo "[entrypoint] DB chưa sẵn sàng, thử lại ($i/30)..."; sleep 2
  done
fi
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers
