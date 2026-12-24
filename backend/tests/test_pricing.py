from datetime import datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from app.core.pricing import ticket_price

TZ = ZoneInfo("Asia/Ho_Chi_Minh")


def test_evening_weekday_vip():   # Thứ Tư 19:00, VIP: 100000 x 1.5 x 1.2
    assert ticket_price(Decimal(100000), "VIP", datetime(2026, 11, 18, 19, 0, tzinfo=TZ)) == Decimal(180000)


def test_early_standard():        # Thứ Tư 09:00: x 0.8
    assert ticket_price(Decimal(100000), "STANDARD", datetime(2026, 11, 18, 9, 0, tzinfo=TZ)) == Decimal(80000)


def test_weekend_couple():        # Thứ Bảy: x 2.0 x 1.3 (cuối tuần ưu tiên hơn khung giờ)
    assert ticket_price(Decimal(100000), "COUPLE", datetime(2026, 11, 21, 9, 0, tzinfo=TZ)) == Decimal(260000)
