"""Pengaturan email pengirim (SMTP) dan kunci Turnstile oleh admin. Rahasianya disimpan terenkripsi dan tidak pernah dikembalikan."""
import re
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field, SecretStr

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.services import captcha, mailer

router = APIRouter(prefix="/admin/mail", tags=["admin"])
_HOST = re.compile(r"^[A-Za-z0-9.-]{3,253}$")


class SmtpConfigOut(BaseModel):
    host: str
    port: int
    security: str
    username: str
    from_email: str
    from_name: str


class MailStatusOut(BaseModel):
    configured: bool
    source: str | None
    config: SmtpConfigOut | None
    password_set: bool
    password_last4: str | None


class MailConfigIn(BaseModel):
    host: str = Field(min_length=3, max_length=253)
    port: int = Field(ge=1, le=65535)
    security: Literal["ssl", "starttls", "none"]
    username: str = Field(default="", max_length=254)
    # Kosong = pakai password yang sudah tersimpan
    password: SecretStr | None = Field(default=None, max_length=512)
    from_email: EmailStr
    from_name: str = Field(default="MANABI", min_length=1, max_length=80)


class MailTestOut(BaseModel):
    sent_to: str


@router.get("", response_model=MailStatusOut)
def get_status(_: AdminUser, db: DbSession):
    return mailer.status(db)


@router.put("", response_model=MailStatusOut)
@limiter.limit("10/minute")
def set_config(request: Request, body: MailConfigIn, user: AdminUser, db: DbSession):
    host = body.host.strip().lower()
    if not _HOST.fullmatch(host):
        raise HTTPException(422, detail={"code": "invalid_host", "message": "Host SMTP tidak valid."})
    cfg = mailer.SmtpConfig(host=host, port=body.port, security=body.security, username=body.username.strip(),
                            from_email=str(body.from_email), from_name=" ".join(body.from_name.split()))
    pw = body.password.get_secret_value() if body.password and body.password.get_secret_value() else None
    mailer.save(db, cfg, pw, user.id)
    db.commit()
    return mailer.status(db)


@router.delete("", response_model=MailStatusOut)
def delete_config(user: AdminUser, db: DbSession):
    mailer.delete(db, user.id)
    db.commit()
    return mailer.status(db)


@router.post("/test", response_model=MailTestOut)
@limiter.limit("5/minute")
def send_test(request: Request, user: AdminUser, db: DbSession):
    """Kirim email uji ke alamat akun admin yang sedang login."""
    try:
        mailer.send_configured(
            db, user.email, "Email uji MANABI",
            "Email pengirim MANABI sudah bekerja. Student ID siswa akan dikirim dari alamat ini.\n\nMANABI 学び",
        )
    except mailer.MailError as e:
        raise HTTPException(502, detail={"code": "email_failed", "message": str(e)}) from None
    from app.services.student_portal import mask_email
    return MailTestOut(sent_to=mask_email(user.email))


# ------------------------------------------------------------------ centang "Saya bukan robot" (docs/235)
captcha_router = APIRouter(prefix="/admin/captcha", tags=["admin"])


class CaptchaOut(BaseModel):
    site_key: str | None


class CaptchaIn(BaseModel):
    site_key: str = Field(min_length=10, max_length=100, pattern=r"^[A-Za-z0-9_-]+$")
    secret: SecretStr = Field(min_length=10, max_length=200)
    token: str = Field(min_length=1, max_length=2048, description="Centang percobaan di Setting, bukti kedua kuncinya cocok")


def _captcha(db: DbSession) -> CaptchaOut:
    pair = captcha.keys(db)
    return CaptchaOut(site_key=pair[0] if pair else None)


@captcha_router.get("", response_model=CaptchaOut)
def get_captcha(_: AdminUser, db: DbSession):
    return _captcha(db)


@captcha_router.put("", response_model=CaptchaOut)
@limiter.limit("10/minute")
def set_captcha(request: Request, body: CaptchaIn, user: AdminUser, db: DbSession):
    try:
        captcha.save(db, body.site_key, body.secret.get_secret_value().strip(), body.token, user.id)
    except captcha.CaptchaError as e:
        raise HTTPException(422, detail={"code": e.code, "message": e.message}) from None
    return _captcha(db)


@captcha_router.delete("", response_model=CaptchaOut)
def delete_captcha(user: AdminUser, db: DbSession):
    captcha.delete(db, user.id)
    return _captcha(db)
