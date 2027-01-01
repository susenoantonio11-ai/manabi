"""Backend lokal untuk e2e/login-guard.mjs (docs/235): Cloudflare dan pengiriman email ditirukan, sisanya sungguhan.

    python -m scripts.e2e_login_guard [port]

Tanda centang "manusia" diterima, yang lain ditolak. Email terakhir disajikan di /uji/email. Berhenti sendiri di production.
"""
import sys

import uvicorn
from sqlalchemy import delete, update

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.main import app
from app.models import AppSecret, AuditLog, User, UserSettings
from app.models.enums import UserRole
from app.services import captcha, mailer

OFFICIAL, PASSWORD = "lg-official@example.com", "DemoPass123!"


def main() -> None:
    if get_settings().environment == "production":
        raise SystemExit("Hanya untuk komputer pengembang.")
    with SessionLocal() as db:
        db.execute(delete(User).where(User.email.like("lg-%@example.com")))
        db.execute(delete(AppSecret).where(AppSecret.name.in_((captcha.SITE, captcha.SECRET))))
        db.execute(update(AuditLog).where(AuditLog.action == captcha.WITHOUT).values(ip_address="lama"))
        for email, name, role in ((OFFICIAL, "Akun Uji", UserRole.ADMIN), ("lg-siswa@example.com", "Siswa Uji", UserRole.LEARNER)):
            user = User(email=email, display_name=name, role=role, password_hash=hash_password(PASSWORD))
            user.settings = UserSettings()
            db.add(user)
        db.commit()
    box: list[str] = []
    limiter.enabled = False
    captcha.verify = lambda secret, token: token == "manusia" and secret == "rahasia-uji-123"
    mailer.effective = lambda db: (mailer.SmtpConfig("smtp.example.com", 465, "ssl", "", "noreply@example.com"), "x", "database")
    mailer.send = lambda cfg, pw, to, subject, text, html=None, **_: box.append(text)
    app.add_api_route("/api/v1/uji/email", lambda: {"text": box[-1] if box else None})
    uvicorn.run(app, port=int(sys.argv[1]) if len(sys.argv) > 1 else 8000, log_level="warning")


if __name__ == "__main__":
    main()
