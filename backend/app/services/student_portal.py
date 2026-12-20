"""Logika Student Portal: daftar Student ID, login portal, dan token sesi siswa.

Sesi siswa disimpan di cookie httpOnly terpisah (manabi_student) berisi JWT bertipe "student" yang
mengikat user_id + student_id. Cookie ini hanya berlaku bila akun MANABI yang sama sedang login."""
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models import StudentAccount, User
from app.models.student import STUDENT_NUMBER_SEQ
from app.services import audit
from app.services.auth_service import AuthError

STUDENT_COOKIE = "manabi_student"
_DUMMY_HASH = hash_password("dummy-student-password-1")


def new_student_id(db: Session) -> str:
    """Format MNB-YY-NNNNN, contoh MNB-26-00001. Nomor urut dari sequence Postgres (aman dari tabrakan)."""
    n = db.scalar(select(STUDENT_NUMBER_SEQ.next_value()))
    return f"MNB-{datetime.now(UTC):%y}-{n:05d}"


def normalize_student_id(raw: str) -> str:
    return raw.strip().upper()


def get_by_user(db: Session, user_id: uuid.UUID) -> StudentAccount | None:
    return db.scalar(select(StudentAccount).where(StudentAccount.user_id == user_id))


def enroll(db: Session, user: User, full_name: str, target_level: str, password: str, ip: str | None = None) -> StudentAccount:
    if get_by_user(db, user.id):
        raise AuthError("already_enrolled", "Akun ini sudah punya Student ID")
    student = StudentAccount(
        user_id=user.id, student_id=new_student_id(db), full_name=full_name,
        target_level=target_level, password_hash=hash_password(password),
        last_login_at=datetime.now(UTC),
    )
    db.add(student)
    db.flush()
    audit.record(db, "student.enroll", user.id, "student_account", student.student_id, ip=ip)
    db.commit()
    db.refresh(student)
    return student


def authenticate(db: Session, student_id: str, password: str, ip: str | None = None) -> StudentAccount:
    sid = normalize_student_id(student_id)
    student = db.scalar(select(StudentAccount).where(func.upper(StudentAccount.student_id) == sid))
    if student is None:
        verify_password(password, _DUMMY_HASH)
        raise AuthError("invalid_student_credentials", "Student ID atau password portal salah")
    if not verify_password(password, student.password_hash):
        audit.record(db, "student.login_failed", student.user_id, "student_account", student.student_id, ip=ip)
        db.commit()
        raise AuthError("invalid_student_credentials", "Student ID atau password portal salah")
    if not student.is_active or not student.user.is_active:
        raise AuthError("student_inactive", "Student ID dinonaktifkan")
    student.last_login_at = datetime.now(UTC)
    audit.record(db, "student.login", student.user_id, "student_account", student.student_id, ip=ip)
    db.commit()
    return student


def create_student_token(student: StudentAccount) -> str:
    s = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(student.user_id), "sid": student.student_id, "type": "student",
        "iat": now, "exp": now + timedelta(days=s.refresh_token_ttl_days),
    }
    return jwt.encode(payload, s.jwt_secret_key.get_secret_value(), algorithm=s.jwt_algorithm)


def student_from_token(db: Session, token: str | None, user_id: uuid.UUID) -> StudentAccount | None:
    """Student aktif milik user_id bila token sah dan cocok, selain itu None."""
    if not token:
        return None
    s = get_settings()
    try:
        payload = jwt.decode(token, s.jwt_secret_key.get_secret_value(), algorithms=[s.jwt_algorithm])
    except jwt.PyJWTError:
        return None
    if payload.get("type") != "student" or payload.get("sub") != str(user_id):
        return None
    student = get_by_user(db, user_id)
    if student is None or not student.is_active or student.student_id != payload.get("sid"):
        return None
    return student


def mask_email(email: str) -> str:
    """a***@gmail.com: cukup untuk dikenali pemiliknya tanpa membuka alamat lengkap di layar."""
    name, _, domain = email.partition("@")
    return f"{name[:1]}{'*' * max(3, len(name) - 1)}@{domain}" if domain else email


def student_id_email(student: StudentAccount, email: str) -> tuple[str, str, str]:
    """(subject, text, html) pemberitahuan Student ID. Password portal TIDAK pernah dikirim."""
    from html import escape

    url = get_settings().public_app_url.rstrip("/") + "/student-portal"
    subject = f"Student ID MANABI Anda: {student.student_id}"
    text = (
        f"Halo {student.full_name},\n\n"
        f"Pendaftaran Student Portal MANABI berhasil.\n\n"
        f"Student ID   : {student.student_id}\n"
        f"Target JLPT  : {student.target_level}\n"
        f"Email akun   : {email}\n\n"
        f"Login Student Portal dengan Student ID di atas dan password Student Portal yang Anda buat saat mendaftar:\n"
        f"{url}\n\n"
        f"Demi keamanan, password tidak pernah dikirim lewat email. Jika Anda tidak merasa mendaftar, abaikan email ini "
        f"dan hubungi admin MANABI.\n\n"
        f"Salam,\nMANABI 学び\nBeyond Japanese, Beyond Boundaries."
    )
    n, sid, lv, u = escape(student.full_name), escape(student.student_id), escape(student.target_level), escape(url)
    html = f"""<!doctype html><html lang="id"><body style="margin:0;background:#f6f1ec;font-family:Arial,Helvetica,sans-serif;color:#1f2430">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #eadfd8">
<tr><td style="background:#b5121d;padding:22px 28px;color:#ffffff">
<div style="font-family:Georgia,serif;font-size:24px;font-weight:bold;letter-spacing:1px">MANABI 学び</div>
<div style="font-size:12px;opacity:.85;margin-top:4px">Beyond Japanese, Beyond Boundaries.</div></td></tr>
<tr><td style="padding:26px 28px">
<p style="margin:0 0 12px;font-size:15px">Halo <strong>{n}</strong>,</p>
<p style="margin:0 0 18px;font-size:14px;line-height:1.55">Pendaftaran Student Portal MANABI berhasil. Simpan Student ID berikut:</p>
<div style="text-align:center;margin:0 0 18px;padding:16px;border:2px dashed #e1b866;border-radius:12px;background:#fdf7ec">
<div style="font-size:12px;color:#8a5f52;letter-spacing:1px">STUDENT ID</div>
<div style="font-size:26px;font-weight:bold;color:#a5121e;letter-spacing:2px;margin-top:4px">{sid}</div>
<div style="font-size:12px;color:#5b5b66;margin-top:6px">Target JLPT {lv}</div></div>
<p style="margin:0 0 18px;font-size:14px;line-height:1.55">Login Student Portal dengan Student ID ini dan <strong>password Student Portal</strong> yang Anda buat saat mendaftar.</p>
<p style="text-align:center;margin:0 0 20px"><a href="{u}" style="display:inline-block;background:#c9232b;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 26px;border-radius:999px">Buka Student Portal</a></p>
<p style="margin:0;font-size:12px;color:#6b6b76;line-height:1.5">Demi keamanan, password tidak pernah dikirim lewat email. Jika Anda tidak merasa mendaftar, abaikan email ini dan hubungi admin MANABI.</p>
</td></tr></table></td></tr></table></body></html>"""
    return subject, text, html


def send_student_id_email(student_pk: uuid.UUID) -> None:
    """Dipanggil sebagai background task setelah daftar. Gagal kirim hanya dicatat, pendaftaran tetap sah."""
    from app.db.session import SessionLocal
    from app.services import mailer

    with SessionLocal() as db:
        student = db.get(StudentAccount, student_pk)
        if student is None:
            return
        email = student.user.email
        subject, text, html = student_id_email(student, email)
        try:
            mailer.send_configured(db, email, subject, text, html)
            audit.record(db, "student.id_email_sent", student.user_id, "student_account", student.student_id)
        except mailer.MailError as e:
            audit.record(db, "student.id_email_failed", student.user_id, "student_account", student.student_id,
                         meta={"reason": str(e)[:200]})
        db.commit()
