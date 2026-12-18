"""Quy tắc giá vé:  giá vé = base_price x hệ số loại ghế x hệ số khung giờ.

Hệ số nằm trong code để giữ đúng 12 bảng của đề xuất. Nếu muốn Admin chỉnh được trên UI
thì thêm bảng `price_rules` (xem docs/KE_HOACH.md, mục "Quyết định cần chốt").
"""
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from app.core.config import settings

SEAT_MULTIPLIER = {"STANDARD": Decimal("1.0"), "VIP": Decimal("1.5"), "COUPLE": Decimal("2.0")}

EARLY_MULT = Decimal("0.8")     # suất sớm  (< 12:00)
NORMAL_MULT = Decimal("1.0")    # suất chiều (12:00 - 17:59)
EVENING_MULT = Decimal("1.2")   # suất tối  (>= 18:00)
WEEKEND_MULT = Decimal("1.3")   # cuối tuần / ngày lễ (ưu tiên cao nhất)

# Ngày lễ cố định theo (tháng, ngày). Bổ sung thêm tùy ý.
HOLIDAYS = {(1, 1), (4, 30), (5, 1), (9, 2), (12, 24), (12, 25)}


def time_multiplier(start_time: datetime) -> Decimal:
    local = start_time.astimezone(ZoneInfo(settings.APP_TZ))
    d: date = local.date()
    if local.weekday() >= 5 or (d.month, d.day) in HOLIDAYS:
        return WEEKEND_MULT
    if local.hour < 12:
        return EARLY_MULT
    if local.hour >= 18:
        return EVENING_MULT
    return NORMAL_MULT


def ticket_price(base_price: Decimal, seat_type: str, start_time: datetime) -> Decimal:
    price = Decimal(base_price) * SEAT_MULTIPLIER[seat_type] * time_multiplier(start_time)
    return price.quantize(Decimal("1"), rounding=ROUND_HALF_UP)  # làm tròn đến 1 VND
