"""Sinh sơ đồ ghế mặc định: ~60% hàng đầu STANDARD, tiếp theo VIP, hàng cuối COUPLE."""
import math


def generate_layout(rows: int, cols: int) -> list[tuple[str, int, str]]:
    vip_start = math.ceil(rows * 0.6)
    out = []
    for r in range(rows):
        letter = chr(65 + r)
        if r == rows - 1 and rows >= 2:
            seat_type = "COUPLE"
        elif r >= vip_start:
            seat_type = "VIP"
        else:
            seat_type = "STANDARD"
        for n in range(1, cols + 1):
            out.append((letter, n, seat_type))
    return out
