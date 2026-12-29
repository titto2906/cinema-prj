"""Smoke test toàn bộ 3 luồng qua HTTP (FastAPI TestClient -> PostgreSQL thật)."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.security import hash_password
from app.db import engine
from app.main import app

client = TestClient(app)


def login(email, pw="x123456"):
    r = client.post("/api/v1/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def staff_and_admin(world):
    with engine.begin() as c:
        ids = [c.execute(text("INSERT INTO users (full_name,email,password_hash,role) VALUES ('s',:e,:h,:r) RETURNING id"),
                         {"e": f"{r.lower()}-{world['showtime']}@test.local", "h": hash_password("x123456"), "r": r}).scalar_one()
               for r in ("STAFF", "ADMIN")]
    yield [f"{r.lower()}-{world['showtime']}@test.local" for r in ("STAFF", "ADMIN")]
    with engine.begin() as c:
        c.execute(text("DELETE FROM ticket_checkins WHERE staff_id = ANY(:i)"), {"i": ids})
        c.execute(text("DELETE FROM users WHERE id = ANY(:i)"), {"i": ids})


def test_booking_payment_qr_checkin_flow(world, staff_and_admin):
    staff_email, admin_email = staff_and_admin
    with engine.connect() as c:
        email = c.execute(text("SELECT email FROM users WHERE id=:i"), {"i": world["users"][0]}).scalar_one()
        email2 = c.execute(text("SELECT email FROM users WHERE id=:i"), {"i": world["users"][1]}).scalar_one()
    cust, cust2 = login(email), login(email2)
    sid, seat = world["showtime"], world["seats"][1]

    # Sơ đồ ghế (public) + view
    seats = client.get(f"/api/v1/showtimes/{sid}/seats").json()
    assert {s["status"] for s in seats} == {"AVAILABLE"}

    # Phân quyền: chưa đăng nhập -> 401, customer vào admin -> 403
    assert client.post("/api/v1/bookings", json={"showtime_id": sid, "seat_ids": [seat]}).status_code == 401
    assert client.get("/api/v1/reports/revenue", headers=cust).status_code == 403

    # Giữ ghế -> người thứ 2 bị 409
    r = client.post("/api/v1/bookings", headers=cust, json={"showtime_id": sid, "seat_ids": [seat]})
    assert r.status_code == 201, r.text
    bid = r.json()["id"]
    assert client.post("/api/v1/bookings", headers=cust2, json={"showtime_id": sid, "seat_ids": [seat]}).status_code == 409
    assert client.get(f"/api/v1/showtimes/{sid}/seats").json()[1]["status"] == "HELD"

    # Quyền riêng tư: user 2 không xem được đơn của user 1
    assert client.get(f"/api/v1/bookings/{bid}", headers=cust2).status_code == 404
    assert client.post("/api/v1/payments/confirm", headers=cust2, json={"booking_id": bid, "payment_method": "MOMO"}).status_code == 404

    # Combo + thanh toán
    assert client.put(f"/api/v1/bookings/{bid}/concessions", headers=cust,
                      json={"concessions": [{"concession_id": world["concession"], "quantity": 2}]}).status_code == 200
    pay = client.post("/api/v1/payments/confirm", headers=cust, json={"booking_id": bid, "payment_method": "MOMO"})
    assert pay.status_code == 200, pay.text
    assert client.post("/api/v1/payments/confirm", headers=cust, json={"booking_id": bid, "payment_method": "MOMO"}).status_code == 409

    mine = client.get("/api/v1/bookings/my-tickets", headers=cust).json()
    qr = mine[0]["tickets"][0]["qr_code"]
    assert mine[0]["status"] == "PAID" and qr.startswith("TK-")
    assert client.get("/api/v1/bookings/my-tickets", headers=cust2).json() == []

    # Soát vé: customer 403; suất còn 2 ngày -> "chưa đến giờ"; dời suất về 30 phút nữa -> OK; lần 2 -> 409
    st = login(staff_email)
    assert client.post("/api/v1/checkin/verify", headers=cust, json={"qr_code": qr}).status_code == 403
    assert client.post("/api/v1/checkin/verify", headers=st, json={"qr_code": qr}).status_code == 400
    soon = datetime.now(timezone.utc) + timedelta(minutes=30)
    with engine.begin() as c:
        c.execute(text("UPDATE showtimes SET start_time=:s, end_time=:e WHERE id=:i"),
                  {"s": soon, "e": soon + timedelta(minutes=115), "i": sid})
    assert client.post("/api/v1/checkin/verify", headers=st, json={"qr_code": qr}).json()["result"] == "OK"
    assert client.post("/api/v1/checkin/verify", headers=st, json={"qr_code": qr}).status_code == 409
    assert client.post("/api/v1/checkin/verify", headers=st, json={"qr_code": "TK-fake"}).status_code == 404

    # Báo cáo (admin)
    rep = client.get("/api/v1/reports/revenue", headers=login(admin_email))
    assert rep.status_code == 200 and "summary" in rep.json()
    assert client.get("/api/v1/reports/checkin", headers=login(admin_email)).status_code == 200


def test_showtime_overlap_rejected(world, staff_and_admin):
    admin = login(staff_and_admin[1])
    start = (datetime.now(timezone.utc) + timedelta(days=2, minutes=60)).isoformat()   # đè lên suất sẵn có (+2 ngày, dài 115')
    r = client.post("/api/v1/admin/showtimes", headers=admin,
                    json={"movie_id": world["movie"], "auditorium_id": world["aud"], "start_time": start, "base_price": 90000})
    assert r.status_code == 409
    ok = (datetime.now(timezone.utc) + timedelta(days=2, minutes=115)).isoformat()      # sát liền kề: được phép
    r = client.post("/api/v1/admin/showtimes", headers=admin,
                    json={"movie_id": world["movie"], "auditorium_id": world["aud"], "start_time": ok, "base_price": 90000})
    assert r.status_code == 201, r.text
    # end_time = start + 100' phim + 15' dọn phòng
    s, e = datetime.fromisoformat(r.json()["start_time"]), datetime.fromisoformat(r.json()["end_time"])
    assert e - s == timedelta(minutes=115)
