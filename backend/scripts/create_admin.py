"""Tạo (hoặc đặt lại mật khẩu) tài khoản ADMIN cho môi trường thật.
    python -m scripts.create_admin admin@yourdomain.com 'MatKhauManh!'"""
import sys

from sqlalchemy import text

from app.core.security import hash_password
from app.db import engine

if len(sys.argv) != 3:
    sys.exit(__doc__)
email, pw = sys.argv[1].lower(), sys.argv[2]
with engine.begin() as c:
    c.execute(text("""INSERT INTO users (full_name, email, password_hash, role) VALUES ('Admin', :e, :h, 'ADMIN')
                      ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'ADMIN'"""),
              {"e": email, "h": hash_password(pw)})
print("OK:", email)
