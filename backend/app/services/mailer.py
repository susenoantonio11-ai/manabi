"""Pengiriman email (SMTP) MANABI, mis. pemberitahuan Student ID.

Pengaturan pengirim diisi admin di menu Setting dan disimpan TERENKRIPSI di app_secrets:
- mail.smtp_config   : JSON host, port, security (ssl|starttls|none), username, from_email, from_name
- mail.smtp_password : password SMTP (tidak pernah dikembalikan API, tidak masuk log/audit)
Cadangan: env SMTP_HOST, SMTP_PORT, SMTP_SECURITY, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM_EMAIL, SMTP_FROM_NAME.
"""
import json
import logging
import smtplib
import ssl
import uuid
from dataclasses import asdict, dataclass
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

from sqlalchemy.orm import Session

from app.core import secret_box
from app.core.config import get_settings

log = logging.getLogger("app.mailer")

CONFIG_NAME = "mail.smtp_config"
PASSWORD_NAME = "mail.smtp_password"
SECURITY = ("ssl", "starttls", "none")


class MailError(Exception):
    pass


@dataclass
class SmtpConfig:
    host: str
    port: int
    security: str
    username: str
    from_email: str
    from_name: str = "MANABI"


def _db_values(db: Session) -> tuple[dict | None, str | None, str | None]:
    """(config, password, password_last4) dari DB, None bila belum diisi / gagal dekripsi."""
    from app.models import AppSecret
    cfg_row, pw_row = db.get(AppSecret, CONFIG_NAME), db.get(AppSecret, PASSWORD_NAME)
    cfg = pw = None
    try:
        cfg = json.loads(secret_box.decrypt(cfg_row.ciphertext)) if cfg_row else None
        pw = secret_box.decrypt(pw_row.ciphertext) if pw_row else None
    except (secret_box.SecretDecryptError, ValueError):
        log.error("Pengaturan email tidak bisa didekripsi (master key berubah?). Isi ulang di Setting.")
        return None, None, None
    return cfg, pw, (pw_row.last4 if pw_row else None)


def _env_config() -> tuple[SmtpConfig | None, str | None]:
    s = get_settings()
    if not s.smtp_host or not s.smtp_from_email:
        return None, None
    pw = s.smtp_password.get_secret_value() if s.smtp_password else None
    return SmtpConfig(s.smtp_host, s.smtp_port, s.smtp_security, s.smtp_username or "", s.smtp_from_email,
                      s.smtp_from_name), pw


def effective(db: Session) -> tuple[SmtpConfig | None, str | None, str | None]:
    """(config, password, sumber) yang dipakai: database dulu, lalu env."""
    cfg, pw, _ = _db_values(db)
    if cfg:
        return SmtpConfig(**cfg), pw, "database"
    env_cfg, env_pw = _env_config()
    return env_cfg, env_pw, ("environment" if env_cfg else None)


def status(db: Session) -> dict:
    cfg, pw, source = effective(db)
    _, _, last4 = _db_values(db)
    return {
        "configured": cfg is not None,
        "source": source,
        "config": asdict(cfg) if cfg else None,
        "password_set": bool(pw),
        "password_last4": last4 if source == "database" else ((pw or "")[-2:] or None),
    }


def save(db: Session, cfg: SmtpConfig, password: str | None, user_id: uuid.UUID | None) -> None:
    """Simpan pengaturan. password None = pakai password yang sudah tersimpan."""
    from app.models import AppSecret
    from app.services import audit

    def put(name: str, plain: str, last4: str) -> None:
        row = db.get(AppSecret, name)
        if row is None:
            row = AppSecret(name=name)
            db.add(row)
        row.ciphertext = secret_box.encrypt(plain)
        row.last4 = last4
        row.key_id = secret_box.key_id()
        row.updated_by = user_id

    put(CONFIG_NAME, json.dumps(asdict(cfg)), "cfg")
    if password:
        put(PASSWORD_NAME, password, password[-2:].rjust(2, "*"))
    audit.record(db, "mail.smtp_set", user_id=user_id, entity_type="app_secret", entity_id=CONFIG_NAME,
                 meta={"host": cfg.host, "port": cfg.port, "from": cfg.from_email, "password_changed": bool(password)})


def delete(db: Session, user_id: uuid.UUID | None) -> None:
    from app.models import AppSecret
    from app.services import audit
    for name in (CONFIG_NAME, PASSWORD_NAME):
        row = db.get(AppSecret, name)
        if row is not None:
            db.delete(row)
    audit.record(db, "mail.smtp_delete", user_id=user_id, entity_type="app_secret", entity_id=CONFIG_NAME)


def send(cfg: SmtpConfig, password: str | None, to: str, subject: str, text: str, html: str | None = None,
         timeout: float = 20.0) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((cfg.from_name or "MANABI", cfg.from_email))
    msg["To"] = to
    msg["Message-ID"] = make_msgid(domain=cfg.from_email.split("@")[-1])
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    ctx = ssl.create_default_context()
    try:
        if cfg.security == "ssl":
            server: smtplib.SMTP = smtplib.SMTP_SSL(cfg.host, cfg.port, timeout=timeout, context=ctx)
        else:
            server = smtplib.SMTP(cfg.host, cfg.port, timeout=timeout)
        with server:
            if cfg.security == "starttls":
                server.starttls(context=ctx)
            if cfg.username:
                server.login(cfg.username, password or "")
            server.send_message(msg)
    except smtplib.SMTPAuthenticationError:
        raise MailError("Login SMTP ditolak. Periksa username dan password email pengirim.") from None
    except (smtplib.SMTPException, OSError) as e:
        raise MailError(f"Gagal mengirim email ({type(e).__name__}). Periksa host, port, dan keamanan koneksi.") from None


def send_configured(db: Session, to: str, subject: str, text: str, html: str | None = None) -> None:
    cfg, pw, _ = effective(db)
    if cfg is None:
        raise MailError("Email pengirim belum diatur.")
    send(cfg, pw, to, subject, text, html)
