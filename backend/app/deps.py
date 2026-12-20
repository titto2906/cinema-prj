from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt import InvalidTokenError
from sqlalchemy import Connection, text

from app.core.security import decode_token
from app.db import get_conn

oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")


def get_current_user(token: str = Depends(oauth2), conn: Connection = Depends(get_conn)) -> dict:
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
    except (InvalidTokenError, KeyError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token không hợp lệ hoặc đã hết hạn")
    row = conn.execute(
        text("SELECT id, full_name, email, phone, role FROM users WHERE id = :id"), {"id": user_id}
    ).mappings().first()
    if not row:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Tài khoản không tồn tại")
    return dict(row)


def require_roles(*roles: str):
    """Phân quyền ở BACKEND (frontend chỉ ẩn/hiện menu cho đẹp, không phải bảo mật)."""

    def checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Không đủ quyền truy cập")
        return user

    return checker


customer_only = require_roles("CUSTOMER")
staff_or_admin = require_roles("STAFF", "ADMIN")
admin_only = require_roles("ADMIN")
any_user = require_roles("CUSTOMER", "STAFF", "ADMIN")
