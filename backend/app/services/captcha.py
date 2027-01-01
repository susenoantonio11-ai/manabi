"""Centang "Saya bukan robot" di login dan daftar, memakai Cloudflare Turnstile (docs/235).

Kedua kuncinya diisi akun official di Setting dan disimpan terenkripsi. Belum diisi = tidak ada centang.
Aplikasi Android dan pengunjung yang browsernya memblokir Cloudflare tidak bisa mengirim tanda centang. Mereka tetap
boleh mencoba, tetapi hanya beberapa kali per alamat internet (`without_token`), jadi robot tidak mendapat jalan pintas.
"""
import logging
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import secret_box
from app.models import AppSecret, AuditLog
from app.services import audit

log = logging.getLogger("app.captcha")
VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
SITE, SECRET = "turnstile.site_key", "turnstile.secret_key"
WITHOUT = "auth.without_captcha"
# Percobaan tanpa tanda centang per alamat internet
FREE, WINDOW = 5, timedelta(hours=1)


class CaptchaError(Exception):
    def __init__(self, code: str, message: str):
        self.code, self.message = code, message
        super().__init__(message)


def keys(db: Session) -> tuple[str, str] | None:
    """(site key, secret). Site key memang terlihat di halaman, secret tidak pernah keluar dari server."""
    rows = {r.name: r for r in db.scalars(select(AppSecret).where(AppSecret.name.in_((SITE, SECRET))))}
    if len(rows) < 2:
        return None
    try:
        return secret_box.decrypt(rows[SITE].ciphertext), secret_box.decrypt(rows[SECRET].ciphertext)
    except secret_box.SecretDecryptError:
        log.error("Kunci Turnstile tidak bisa didekripsi. Isi ulang di Setting.")
        return None


def verify(secret: str, token: str) -> bool | None:
    """None = Cloudflare tidak bisa dihubungi atau kunci di server ditolak, jadi bukan kesalahan pengunjung."""
    try:
        data = httpx.post(VERIFY_URL, data={"secret": secret, "response": token}, timeout=5).json()
    except (httpx.HTTPError, ValueError) as e:
        log.warning("Turnstile tidak menjawab: %s", type(e).__name__)
        return None
    if data.get("success"):
        return True
    errors = data.get("error-codes") or []
    if {"internal-error", "invalid-input-secret", "missing-input-secret"} & set(errors):
        log.error("Turnstile menolak memeriksa: %s", errors)
        return None
    return False


def check(db: Session, token: str | None, ip: str | None) -> None:
    pair = keys(db)
    if pair is None:
        return
    db.commit()     # jangan menahan koneksi database selama menunggu Cloudflare
    verdict = verify(pair[1], token) if token else None
    if verdict:
        return
    if verdict is False:
        raise CaptchaError("captcha_failed", "Centang \"Saya bukan robot\" sudah kedaluwarsa. Centang lagi.")
    since = datetime.now(UTC) - WINDOW
    used = db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.created_at > since, AuditLog.action == WITHOUT, AuditLog.ip_address == ip)) or 0
    if used >= FREE:
        raise CaptchaError("captcha_required", "Centang \"Saya bukan robot\" dulu, atau coba lagi satu jam lagi.")
    audit.record(db, WITHOUT, ip=ip)
    db.commit()


def save(db: Session, site_key: str, secret: str, token: str, user_id: uuid.UUID) -> None:
    """Disimpan hanya bila pasangan kuncinya terbukti bekerja, supaya salah tempel tidak mengganggu login siswa."""
    if verify(secret, token) is not True:
        raise CaptchaError("captcha_keys", "Cloudflare menolak pasangan kunci ini. Periksa Secret Key, lalu centang lagi.")
    for name, plain in ((SITE, site_key), (SECRET, secret)):
        row = db.get(AppSecret, name) or AppSecret(name=name)
        row.ciphertext, row.last4, row.key_id, row.updated_by = secret_box.encrypt(plain), plain[-4:], secret_box.key_id(), user_id
        db.add(row)
    audit.record(db, "captcha.set", user_id, "app_secret", SITE)
    db.commit()


def delete(db: Session, user_id: uuid.UUID) -> None:
    for name in (SITE, SECRET):
        if row := db.get(AppSecret, name):
            db.delete(row)
    audit.record(db, "captcha.delete", user_id, "app_secret", SITE)
    db.commit()
