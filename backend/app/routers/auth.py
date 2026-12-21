from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import Connection, text
from sqlalchemy.exc import IntegrityError

from app.core.security import create_access_token, hash_password, verify_password
from app.db import get_conn
from app.deps import get_current_user
from app.schemas import LoginIn, RegisterIn

router = APIRouter(prefix="/auth", tags=["Auth"])


def _login(conn: Connection, email: str, password: str) -> dict:
    u = conn.execute(
        text("SELECT id, full_name, email, role, password_hash FROM users WHERE lower(email) = lower(:e)"),
        {"e": email},
    ).mappings().first()
    if not u or not verify_password(password, u["password_hash"]):
        raise HTTPException(401, "Sai email hoặc mật khẩu")
    return {
        "access_token": create_access_token(u["id"], u["role"]),
        "token_type": "bearer",
        "user": {"id": u["id"], "full_name": u["full_name"], "email": u["email"], "role": u["role"]},
    }


@router.post("/register", status_code=201)
def register(body: RegisterIn, conn: Connection = Depends(get_conn)):
    try:
        row = conn.execute(
            text("""INSERT INTO users (full_name, email, phone, password_hash, role)
                    VALUES (:n, lower(:e), :p, :h, 'CUSTOMER') RETURNING id, full_name, email, role"""),
            {"n": body.full_name, "e": body.email, "p": body.phone, "h": hash_password(body.password)},
        ).mappings().one()
    except IntegrityError:
        raise HTTPException(409, "Email đã được đăng ký")
    return dict(row)


@router.post("/login")
def login(body: LoginIn, conn: Connection = Depends(get_conn)):
    return _login(conn, body.email, body.password)


@router.post("/token", include_in_schema=True)
def token_for_swagger(form: OAuth2PasswordRequestForm = Depends(), conn: Connection = Depends(get_conn)):
    """Dùng cho nút 'Authorize' của Swagger UI (username = email)."""
    return _login(conn, form.username, form.password)


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user
