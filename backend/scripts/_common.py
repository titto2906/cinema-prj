from sqlalchemy import text

from app.core.security import hash_password

DEFAULT_PASSWORD = "Password@123"   # chỉ dùng cho dữ liệu demo/dev, tuyệt đối không dùng trên production

CONCESSIONS = [
    ("Bắp rang bơ (M)", "Bắp vừa vị bơ", 45000), ("Bắp rang bơ (L)", "Bắp lớn vị bơ", 59000),
    ("Coca-Cola (M)", "Nước ngọt ly vừa", 29000), ("Coca-Cola (L)", "Nước ngọt ly lớn", 35000),
    ("Combo 1 người", "1 bắp M + 1 nước M", 69000), ("Combo 2 người", "1 bắp L + 2 nước M", 109000),
    ("Hot dog", "Xúc xích nướng", 39000), ("Nước suối", "Chai 500ml", 15000),
]
GENRES = ["Hành động", "Hài", "Kinh dị", "Tình cảm", "Hoạt hình", "Khoa học viễn tưởng", "Phiêu lưu", "Tâm lý"]
ALL_TABLES = ("ticket_checkins, payments, booking_concessions, tickets, bookings, showtimes, "
              "seats, auditoriums, cinemas, movies, concessions, users")


def truncate_all(conn) -> None:
    conn.execute(text(f"TRUNCATE {ALL_TABLES} RESTART IDENTITY CASCADE"))


def insert_concessions(conn) -> None:
    conn.execute(text("INSERT INTO concessions (name, description, price) VALUES (:n, :d, :p)"),
                 [{"n": n, "d": d, "p": p} for n, d, p in CONCESSIONS])


def fix_sequences(conn) -> None:
    for t in ("users cinemas auditoriums seats movies showtimes bookings tickets concessions "
              "booking_concessions payments ticket_checkins").split():
        conn.execute(text(f"SELECT setval(pg_get_serial_sequence('{t}', 'id'), COALESCE((SELECT max(id) FROM {t}), 1), "
                          f"(SELECT max(id) FROM {t}) IS NOT NULL)"))


def password_hash() -> str:
    return hash_password(DEFAULT_PASSWORD)
