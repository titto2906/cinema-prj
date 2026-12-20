from datetime import date, datetime

from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=6, max_length=72)


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)  # không dùng EmailStr để login không bị chặn vì domain lạ
    password: str


class ConcessionItem(BaseModel):
    concession_id: int
    quantity: int = Field(gt=0, le=20)


class BookingCreate(BaseModel):
    showtime_id: int
    seat_ids: list[int] = Field(min_length=1, max_length=8)
    concessions: list[ConcessionItem] = []


class ConcessionsUpdate(BaseModel):
    concessions: list[ConcessionItem]


class PaymentConfirm(BaseModel):
    booking_id: int
    payment_method: str = Field(pattern="^(CARD|MOMO|ZALOPAY|BANKING)$")


class CheckinVerify(BaseModel):
    qr_code: str
    auditorium_id: int | None = None   # phòng chiếu của cổng soát vé (tùy chọn)


class MovieIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    duration_minutes: int = Field(gt=0, le=600)
    release_date: date | None = None
    poster_url: str | None = None
    genre: str | None = None
    is_active: bool = True


class CinemaIn(BaseModel):
    name: str
    address: str
    city: str
    phone: str | None = None


class AuditoriumIn(BaseModel):
    cinema_id: int
    name: str
    rows: int = Field(ge=1, le=26, default=8)
    cols: int = Field(ge=1, le=30, default=10)


class ShowtimeIn(BaseModel):
    movie_id: int
    auditorium_id: int
    start_time: datetime
    base_price: float = Field(gt=0, default=90000)
