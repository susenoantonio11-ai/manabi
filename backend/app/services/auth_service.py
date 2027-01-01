import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token, hash_password, hash_refresh_token, new_refresh_token, verify_password,
)
from app.models import RefreshToken, User, UserSettings
from app.schemas.auth import DeviceOut
from app.services import audit

# Hash dummy untuk menyamakan waktu respons saat email tidak ditemukan (mitigasi user enumeration)
_DUMMY_HASH = hash_password("dummy-password-for-timing-1")


class AuthError(Exception):
    def __init__(self, code: str, message: str):
        self.code, self.message = code, message
        super().__init__(message)


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(func.lower(User.email) == email.lower()))


def register_user(db: Session, email: str, password: str, display_name: str, ip: str | None = None) -> User:
    if get_user_by_email(db, email):
        raise AuthError("email_taken", "Email sudah terdaftar")
    user = User(email=email.lower(), password_hash=hash_password(password), display_name=display_name)
    user.settings = UserSettings()
    db.add(user)
    db.flush()
    audit.record(db, "auth.register", user.id, "user", str(user.id), ip=ip)
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str, ip: str | None = None) -> User:
    from app.services.login_guard import check_attempts

    user = get_user_by_email(db, email)
    if user is None:
        verify_password(password, _DUMMY_HASH)
        audit.record(db, "auth.login_unknown", ip=ip)      # emailnya sengaja tidak disimpan
        db.commit()
        raise AuthError("invalid_credentials", "Email atau password salah")
    check_attempts(db, user.id, ip)
    if not verify_password(password, user.password_hash):
        audit.record(db, "auth.login_failed", user.id, ip=ip)
        db.commit()
        raise AuthError("invalid_credentials", "Email atau password salah")
    if not user.is_active:
        raise AuthError("inactive", "Akun dinonaktifkan")
    user.last_login_at = datetime.now(UTC)
    audit.record(db, "auth.login", user.id, ip=ip)
    db.commit()
    return user


def issue_tokens(db: Session, user: User, user_agent: str | None = None) -> tuple[str, str]:
    s = get_settings()
    plain, hashed = new_refresh_token()
    db.add(RefreshToken(user_id=user.id, token_hash=hashed, user_agent=(user_agent or "")[:255],
                        expires_at=datetime.now(UTC) + timedelta(days=s.refresh_token_ttl_days)))
    db.commit()
    return create_access_token(user.id, user.role.value), plain


def rotate_refresh_token(db: Session, token: str, user_agent: str | None = None) -> tuple[User, str, str]:
    """Rotasi refresh token. Pemakaian ulang token yang sudah dirotasi dianggap pencurian:
    semua sesi user dicabut."""
    now = datetime.now(UTC)
    rt = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(token)).with_for_update())
    if rt is None:
        raise AuthError("invalid_refresh", "Sesi tidak valid")
    if rt.revoked_at is not None:
        db.execute(update(RefreshToken).where(RefreshToken.user_id == rt.user_id, RefreshToken.revoked_at.is_(None))
                   .values(revoked_at=now))
        audit.record(db, "auth.refresh_reuse_detected", rt.user_id)
        db.commit()
        raise AuthError("invalid_refresh", "Sesi tidak valid")
    if rt.expires_at <= now:
        raise AuthError("expired_refresh", "Sesi telah berakhir")
    user = db.get(User, rt.user_id)
    if user is None or not user.is_active:
        raise AuthError("invalid_refresh", "Sesi tidak valid")
    access, plain = issue_tokens(db, user, user_agent)
    new_rt = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(plain)))
    rt.revoked_at = now
    rt.replaced_by_id = new_rt.id if new_rt else None
    db.commit()
    return user, access, plain


def revoke_refresh_token(db: Session, token: str | None) -> None:
    if not token:
        return
    rt = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(token)))
    if rt and rt.revoked_at is None:
        rt.revoked_at = datetime.now(UTC)
        audit.record(db, "auth.logout", rt.user_id)
        db.commit()


def get_active_user(db: Session, user_id: uuid.UUID) -> User | None:
    user = db.get(User, user_id)
    return user if user and user.is_active else None


# ------------------------------------------------------------------ akun sendiri (docs/172)

def update_account(db: Session, user: User, display_name: str | None, email: str | None, password: str | None) -> None:
    changed = []
    if display_name and display_name != user.display_name:
        user.display_name = display_name
        changed.append("display_name")
    if email and email.lower() != user.email.lower():
        if not password or not verify_password(password, user.password_hash):
            raise AuthError("wrong_password", "Kata sandi salah")
        if get_user_by_email(db, email):
            raise AuthError("email_taken", "Email sudah dipakai akun lain")
        user.email = email.lower()
        changed.append("email")
    if changed:
        audit.record(db, "user.account_updated", user.id, "user", str(user.id), meta={"fields": changed})
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AuthError("email_taken", "Email sudah dipakai akun lain") from None


def change_password(db: Session, user: User, current: str, new: str, token: str | None) -> None:
    """Perangkat lain harus masuk lagi dengan kata sandi baru."""
    if not verify_password(current, user.password_hash):
        audit.record(db, "user.password_change_failed", user.id)
        db.commit()
        raise AuthError("wrong_password", "Kata sandi salah")
    user.password_hash = hash_password(new)
    audit.record(db, "user.password_changed", user.id, "user", str(user.id))
    sign_out_devices(db, user, token)


def _signed_in(user: User):
    return select(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None), RefreshToken.expires_at > datetime.now(UTC))


def devices(db: Session, user: User, token: str | None) -> list[DeviceOut]:
    """Perangkat yang masih masuk. Token diganti setiap dipakai, jadi waktu token terakhir = terakhir aktif."""
    mine = hash_refresh_token(token) if token else None
    rows = [DeviceOut(id=t.id, user_agent=t.user_agent or "", active_at=t.created_at, current=t.token_hash == mine)
            for t in db.scalars(_signed_in(user).order_by(RefreshToken.created_at.desc()))]
    return sorted(rows, key=lambda d: not d.current)


def sign_out_devices(db: Session, user: User, token: str | None, only: uuid.UUID | None = None) -> None:
    """Keluarkan satu perangkat, atau semua selain perangkat ini. Barisnya dihapus, bukan ditandai dicabut: token dicabut yang dipakai
    lagi dianggap pencurian dan akan mengeluarkan semua perangkat, termasuk yang ini."""
    mine = hash_refresh_token(token) if token else ""
    q = _signed_in(user).where(RefreshToken.token_hash != mine)
    gone = list(db.scalars(q.where(RefreshToken.id == only) if only else q))
    for t in gone:
        db.delete(t)
    if gone:
        audit.record(db, "auth.devices_signed_out", user.id, meta={"count": len(gone)})
    db.commit()
