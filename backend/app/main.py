"""Điểm vào của backend. Hiện chỉ có /health để chứng minh chuỗi kết nối React -> FastAPI -> PostgreSQL.
Các router nghiệp vụ do nhóm tự thêm (xem docs/TASKS.md) rồi đăng ký bằng api.include_router(...)."""
from fastapi import APIRouter, Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import Connection, text
from app.routers import catalog
from app.routers import auth, catalog

from app.core.config import settings
from app.db import get_conn

app = FastAPI(title="Cinema Booking API", version="0.1.0")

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
app.include_router(api)
