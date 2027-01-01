"""Batas percobaan per akun, kode kedua akun official, dan atur ulang kata sandi (docs/235)."""
import base64
import hashlib
import hmac
import io
import logging
import secrets
import struct
import time
import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import quote, urlencode

import jwt
import segno
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core import secret_box
from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models import AuditLog, PasswordReset, StudentAccount, User, UserTotp
from app.models.enums import UserRole
from app.services import audit
from app.services.auth_service import AuthError, get_user_by_email, sign_out_devices

log = logging.getLogger("app.login_guard")

# ------------------------------------------------------------------ batas per akun
FAILS = ("auth.login_failed", "student.login_failed")
OTP_FAIL = "auth.otp_failed"
UNKNOWN = ("auth.login_unknown", "student.login_unknown")     # akun yang tidak ada
LIMIT, OTP_LIMIT, WINDOW = 10, 5, timedelta(minutes=15)
KNOWN = timedelta(days=30)


def _locked() -> AuthError:
    return AuthError("too_many_attempts", "Terlalu banyak percobaan untuk akun ini. Coba lagi 15 menit lagi.")


def _count(db: Session, user_id: uuid.UUID, actions: tuple[str, ...], since: datetime, ip: str | None = None) -> int:
    q = select(func.count()).select_from(AuditLog).where(AuditLog.user_id == user_id, AuditLog.action.in_(actions), AuditLog.created_at > since)
    return db.scalar(q.where(AuditLog.ip_address == ip) if ip else q) or 0


def check_attempts(db: Session, user_id: uuid.UUID, ip: str | None) -> None:
    """Dihitung dari semua alamat internet. Alamat yang pernah berhasil masuk 30 hari terakhir hanya dihitung salahnya sendiri, supaya
    orang lain tidak bisa mengunci pemilik akun dengan sengaja salah terus."""
    now = datetime.now(UTC)
    known = ip and _count(db, user_id, ("auth.login", "student.login"), now - KNOWN, ip)
    since = max(now - WINDOW, db.scalar(select(func.max(AuditLog.created_at)).where(
        AuditLog.user_id == user_id, AuditLog.action == "auth.password_reset")) or now - WINDOW)
    if _count(db, user_id, FAILS, since, ip if known else None) >= LIMIT:
        raise _locked()


def failed_today(db: Session) -> tuple[int, int]:
    """Login gagal 24 jam terakhir dan banyaknya alamat internet asalnya, untuk Ruang kendali."""
    row = db.execute(select(func.count(), func.count(AuditLog.ip_address.distinct())).where(
        AuditLog.action.in_((*FAILS, *UNKNOWN, OTP_FAIL)), AuditLog.created_at > datetime.now(UTC) - timedelta(days=1))).one()
    return row[0], row[1]


# ------------------------------------------------------------------ kode kedua (TOTP, RFC 6238)
STEP, TICKET_TTL = 30, timedelta(minutes=5)


def _code(secret: str, step: int) -> str:
    digest = hmac.new(base64.b32decode(secret), struct.pack(">Q", step), hashlib.sha1).digest()
    at = digest[-1] & 15
    return f"{(struct.unpack('>I', digest[at:at + 4])[0] & 0x7FFFFFFF) % 1_000_000:06d}"


def _hash(plain: str) -> str:
    return hashlib.sha256(plain.encode()).hexdigest()


def _use_code(row: UserTotp, typed: str) -> bool:
    """Kode enam angka (boleh meleset 30 detik) atau satu kode cadangan. Masing-masing hanya berlaku sekali."""
    typed = "".join(c for c in typed.upper() if c.isalnum())
    if len(typed) == 6 and typed.isascii() and typed.isdigit():
        secret, now = secret_box.decrypt(row.ciphertext), int(time.time()) // STEP
        for step in (now, now - 1, now + 1):
            if step > row.last_step and hmac.compare_digest(_code(secret, step), typed):
                row.last_step = step
                return True
        return False
    if _hash(typed) in row.backup_hashes:
        row.backup_hashes = [h for h in row.backup_hashes if h != _hash(typed)]
        return True
    return False


def _row(db: Session, user_id: uuid.UUID) -> UserTotp | None:
    """Dikunci selama diperiksa, supaya dua permintaan bersamaan tidak memakai kode yang sama."""
    return db.scalar(select(UserTotp).where(UserTotp.user_id == user_id).with_for_update())


def has_second_step(db: Session, user: User) -> bool:
    row = db.get(UserTotp, user.id)
    return user.role == UserRole.ADMIN and row is not None and row.confirmed_at is not None


def status(db: Session, user: User) -> dict:
    row = db.get(UserTotp, user.id)
    on = row is not None and row.confirmed_at is not None
    return {"on": on, "backup_left": len(row.backup_hashes) if on else 0}


def _password(db: Session, user: User, password: str) -> None:
    if not verify_password(password, user.password_hash):
        audit.record(db, "user.totp_denied", user.id)
        db.commit()
        raise AuthError("wrong_password", "Kata sandi salah")


def begin(db: Session, user: User, password: str) -> dict:
    """Kunci baru untuk dipindai. Belum berlaku sampai satu kodenya terbukti benar."""
    _password(db, user, password)
    row = _row(db, user.id)
    if row and row.confirmed_at:
        raise AuthError("totp_on", "Kode kedua sudah terpasang")
    secret = base64.b32encode(secrets.token_bytes(20)).decode()
    row = row or UserTotp(user_id=user.id)
    row.ciphertext, row.last_step, row.backup_hashes = secret_box.encrypt(secret), 0, []
    db.add(row)
    db.commit()
    uri = f"otpauth://totp/{quote(f'MANABI:{user.email}')}?{urlencode({'secret': secret, 'issuer': 'MANABI'})}"
    buf = io.BytesIO()
    segno.make(uri, error="m", micro=False).save(buf, kind="svg", border=3, scale=5, light="#fff")
    return {"secret": secret, "qr": "data:image/svg+xml;base64," + base64.b64encode(buf.getvalue()).decode()}


def confirm(db: Session, user: User, code: str, token: str | None) -> list[str]:
    """Nyalakan dan berikan delapan kode cadangan, yang hanya ditampilkan sekali. Perangkat lain harus masuk lagi."""
    row = _row(db, user.id)
    if row is None or row.confirmed_at:
        raise AuthError("totp_missing", "Mulai pemasangan dari awal")
    if not _use_code(row, code):
        raise AuthError("wrong_code", "Kodenya salah")
    backup = [base64.b32encode(secrets.token_bytes(10)).decode()[:10] for _ in range(8)]
    row.confirmed_at, row.backup_hashes = datetime.now(UTC), [_hash(c) for c in backup]
    audit.record(db, "user.totp_on", user.id, "user", str(user.id))
    sign_out_devices(db, user, token)
    return [f"{c[:5]}-{c[5:]}" for c in backup]


def _check_code(db: Session, user: User, code: str) -> None:
    if _count(db, user.id, (OTP_FAIL,), datetime.now(UTC) - WINDOW) >= OTP_LIMIT:
        raise _locked()
    row = _row(db, user.id)
    if row is None or not _use_code(row, code):
        audit.record(db, OTP_FAIL, user.id)
        db.commit()
        raise AuthError("wrong_code", "Kodenya salah")


def turn_off(db: Session, user: User, password: str, code: str) -> None:
    _password(db, user, password)
    _check_code(db, user, code)
    db.execute(delete(UserTotp).where(UserTotp.user_id == user.id))
    audit.record(db, "user.totp_off", user.id, "user", str(user.id))
    db.commit()


def ticket(user: User, student: StudentAccount | None = None) -> str:
    """Bukti bahwa kata sandinya sudah benar, berlaku lima menit, hanya untuk langkah kedua."""
    s = get_settings()
    return jwt.encode({"sub": str(user.id), "type": "second_step", "student": student is not None, "pw": _stamp(student or user),
                       "exp": datetime.now(UTC) + TICKET_TTL}, s.jwt_secret_key.get_secret_value(), algorithm=s.jwt_algorithm)


def _stamp(owner: User | StudentAccount) -> str:
    """Tiket lama tidak berlaku lagi setelah kata sandinya diganti."""
    return _hash(owner.password_hash)[:16]


def second_step(db: Session, token: str, code: str) -> tuple[User, StudentAccount | None]:
    s = get_settings()
    expired = AuthError("ticket_expired", "Waktunya habis. Masuk lagi dengan kata sandi.")
    try:
        data = jwt.decode(token, s.jwt_secret_key.get_secret_value(), algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub"]})
    except jwt.PyJWTError:
        raise expired from None
    user = db.get(User, uuid.UUID(data["sub"])) if data.get("type") == "second_step" else None
    student = db.scalar(select(StudentAccount).where(StudentAccount.user_id == user.id)) if user and data["student"] else None
    if user is None or not user.is_active or (data["student"] and not (student and student.is_active)) or data["pw"] != _stamp(student or user):
        raise expired
    _check_code(db, user, code)
    audit.record(db, "auth.otp_ok", user.id)
    db.commit()
    return user, student


# ------------------------------------------------------------------ atur ulang kata sandi lewat email
RESET_TTL, RESET_PER_HOUR = timedelta(minutes=30), 3


def _mail(name: str, sid: str | None, url: str) -> tuple[str, str, str]:
    from html import escape
    what = f"ID Siswa {sid}" if sid else "akun MANABI"
    lines = [f"Halo {name},", f"Ada permintaan untuk mengatur ulang kata sandi {what} milikmu. Buka tautan ini dalam 30 menit:"]
    after = "Kalau bukan kamu yang meminta, abaikan email ini. Kata sandimu tidak berubah. MANABI tidak pernah meminta kata sandi lewat email atau chat."
    text = "\n\n".join([*lines, url, after, "MANABI"])
    html = (f'<!doctype html><html lang="id"><body style="margin:0;padding:24px;background:#f6f1ec;font-family:Arial,Helvetica,sans-serif;color:#10131c">'
            f'<div style="max-width:480px;margin:auto;padding:26px 28px;background:#fff;border-radius:12px;font-size:15px;line-height:1.55">'
            f'<p>{escape(lines[0])}</p><p>{escape(lines[1])}</p>'
            f'<p><a href="{escape(url)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#c71925;color:#fff;font-weight:bold;text-decoration:none">Buat kata sandi baru</a></p>'
            f'<p style="font-size:13px">{escape(after)}</p></div></body></html>')
    return f"Atur ulang kata sandi {what}", text, html


def send_reset(identifier: str) -> None:
    """Dijalankan setelah jawaban dikirim, jadi halaman tidak memberi tahu apakah akunnya ada."""
    from app.db.session import SessionLocal
    from app.services import mailer
    with SessionLocal() as db:
        name = identifier.strip()
        student = None
        if "@" in name:
            user = get_user_by_email(db, name)
        else:
            student = db.scalar(select(StudentAccount).where(func.upper(StudentAccount.student_id) == name.upper()))
            user = student.user if student else None
        if user is None or not user.is_active or (student and not student.is_active):
            return
        now = datetime.now(UTC)
        if _count(db, user.id, ("auth.reset_sent",), now - timedelta(hours=1)) >= RESET_PER_HOUR:
            return
        plain = secrets.token_urlsafe(32)
        db.execute(delete(PasswordReset).where(PasswordReset.expires_at < now))
        db.add(PasswordReset(user_id=user.id, target="student" if student else "account", token_hash=_hash(plain), expires_at=now + RESET_TTL))
        audit.record(db, "auth.reset_sent", user.id, "user", str(user.id))
        # Token sesudah tanda # tidak ikut terkirim ke server mana pun, jadi tidak tercatat di log
        mail = _mail(student.full_name if student else user.display_name, student.student_id if student else None,
                     f"{get_settings().public_app_url.rstrip('/')}/reset-password#{plain}")
        to = user.email
        db.commit()
        try:
            mailer.send_configured(db, to, *mail)
        except mailer.MailError as e:
            log.error("Email atur ulang kata sandi gagal: %s", e)


def reset(db: Session, token: str, new: str) -> None:
    row = db.scalar(select(PasswordReset).where(PasswordReset.token_hash == _hash(token), PasswordReset.expires_at > datetime.now(UTC)).with_for_update())
    user = db.get(User, row.user_id) if row else None
    owner = user if row and row.target == "account" else (db.scalar(select(StudentAccount).where(StudentAccount.user_id == user.id)) if user else None)
    if user is None or owner is None or not user.is_active:
        raise AuthError("reset_expired", "Tautannya sudah dipakai atau kedaluwarsa. Minta tautan baru.")
    owner.password_hash = hash_password(new)
    db.execute(delete(PasswordReset).where(PasswordReset.user_id == user.id))
    audit.record(db, "auth.password_reset", user.id, "user", str(user.id), meta={"target": row.target})
    sign_out_devices(db, user, None)
