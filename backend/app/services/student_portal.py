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
