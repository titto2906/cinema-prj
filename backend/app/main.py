"""Điểm vào của backend. Hiện chỉ có /health để chứng minh chuỗi kết nối React -> FastAPI -> PostgreSQL.
Các router nghiệp vụ do nhóm tự thêm (xem docs/TASKS.md) rồi đăng ký bằng api.include_router(...)."""
from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Connection, text
from app.routers import catalog
from app.routers import auth, catalog, bookings, payments, checkin, admin, reports
from contextlib import asynccontextmanager
import logging
import threading

from app.core.config import settings
from app.db import get_conn, engine

from app.services.booking_service import release_expired

def _sweeper(stop: threading.Event) -> None:
    """Job nền: mỗi N giây giải phóng ghế của các đơn quá 5 phút chưa thanh toán."""
    while not stop.wait(settings.SWEEP_INTERVAL_SECONDS):
        try:
            with engine.begin() as conn:
                n = release_expired(conn)
            if n:
                log.info("Đã giải phóng %s đơn hết hạn", n)
        except Exception:  # không để job chết vì lỗi tạm thời (DB restart...)
            log.exception("Sweeper lỗi")


@asynccontextmanager
async def lifespan(_: FastAPI):
    stop = threading.Event()
    threading.Thread(target=_sweeper, args=(stop,), daemon=True).start()
    yield
    stop.set()

app = FastAPI(title="Cinema Booking API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

api = APIRouter(prefix="/api/v1")


@api.get("/health", tags=["Health"])
def health(conn: Connection = Depends(get_conn)):
    conn.execute(text("SELECT 1"))  # nếu DB không nối được -> 500
    return {"status": "ok", "database": "connected"}

api.include_router(auth.router)
api.include_router(catalog.router)
api.include_router(bookings.router)
api.include_router(payments.router)
api.include_router(checkin.router)
api.include_router(admin.router)
api.include_router(reports.router)
app.include_router(api)
