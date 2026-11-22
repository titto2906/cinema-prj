"""Cấu hình đọc từ biến môi trường / file .env (KHÔNG hard-code bí mật trong code)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # postgresql+psycopg://user:pass@HOST:5432/dbname
    #   - docker compose cục bộ : HOST = db
    #   - triển khai 3 VM       : HOST = IP riêng của VM3
    DATABASE_URL: str
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    # Danh sách origin được phép gọi API (phân tách bằng dấu phẩy).
    # Khi frontend dùng Nginx proxy /api thì trình duyệt gọi cùng origin, CORS gần như không cần.
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:8080"

    HOLD_SECONDS: int = 300          # giữ ghế 5 phút (quy tắc nghiệp vụ)
    ROOM_CLEANUP_MINUTES: int = 15   # thời gian dọn phòng cộng vào end_time
    CHECKIN_OPEN_MINUTES: int = 60   # cho phép soát vé trước giờ chiếu tối đa 60 phút
    SWEEP_INTERVAL_SECONDS: int = 30 # chu kỳ job dọn đơn hết hạn
    APP_TZ: str = "Asia/Ho_Chi_Minh"

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")


settings = Settings()
