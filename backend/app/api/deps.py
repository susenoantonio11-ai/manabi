import uuid
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models import User
from app.models.enums import UserRole
from app.services.auth_service import get_active_user

ACCESS_COOKIE = "jlpt_access"
REFRESH_COOKIE = "jlpt_refresh"
VIEW_COOKIE = "manabi_view"  # akun official melihat sebagai siswa (docs/172). Hanya menurunkan hak, jadi tidak perlu dirahasiakan

DbSession = Annotated[Session, Depends(get_db)]


def _extract_token(request: Request) -> str | None:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return request.cookies.get(ACCESS_COOKIE)


def get_current_user(request: Request, db: DbSession) -> User:
    unauthorized = HTTPException(status.HTTP_401_UNAUTHORIZED, detail={"code": "unauthorized", "message": "Silakan login"})
    token = _extract_token(request)
    if not token:
        raise unauthorized
    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise unauthorized from None
    user = get_active_user(db, user_id)
    if user is None:
        raise unauthorized
    if user.role == UserRole.ADMIN and request.cookies.get(VIEW_COOKIE) == "student":
        # Tidak ditandai berubah, jadi peran di database tetap admin
        set_committed_value(user, "role", UserRole.LEARNER)
        user.viewing = True
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_optional_user(request: Request, db: DbSession) -> User | None:
    """Untuk endpoint publik: akun bila sesinya sah, selain itu tamu."""
    try:
        return get_current_user(request, db)
    except HTTPException:
        return None


OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def require_role(*roles: UserRole):
    def checker(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail={"code": "forbidden", "message": "Akses ditolak"})
        return user
    return checker


def require_admin(user: CurrentUser) -> User:
    """RBAC admin: role dibaca dari baris users (via token tepercaya), bukan dari payload/query browser.
    Dipakai di SEMUA operasi pembuatan konten: import, upload, proses, retry, review, verifikasi, publish."""
    if user.role != UserRole.ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            detail={"code": "admin_required", "message": "Admin access required"})
    return user


AdminUser = Annotated[User, Depends(require_admin)]


def require_student(request: Request, user: CurrentUser, db: DbSession) -> User:
    """Gerbang Student Portal: fitur belajar hanya untuk akun yang sedang login Student Portal.
    Admin (pengelola konten) selalu lolos, juga saat melihat sebagai siswa. Bisa dimatikan dengan STUDENT_PORTAL_GATE=false."""
    from app.core.config import get_settings
    from app.services import enrollment, student_portal

    if not get_settings().student_portal_gate or user.role == UserRole.ADMIN or user.viewing:
        return user
    if student_portal.student_from_token(db, request.cookies.get(student_portal.STUDENT_COOKIE), user.id) is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail={
            "code": "student_login_required",
            "message": "Login Student Portal dengan Student ID untuk membuka fitur belajar",
        })
    if not enrollment.has_active(db, user.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail={
            "code": "enrollment_required",
            "message": "Pilih program belajar dan aktifkan enrollment untuk membuka fitur belajar",
        })
    return user


StudentGate = Depends(require_student)


SESSION_HINT = "jlpt_session"
GUEST_HEADER = "x-manabi-guest"  # dikirim halaman setelah sesinya terbukti berakhir. Hanya menurunkan hak akses.


def get_viewer(request: Request, db: DbSession) -> User:
    """Pembaca ruang kelas (docs/166): siswa dan akun official apa adanya, selain itu tamu yang hanya mendapat materi contoh.
    Endpoint yang memakainya wajib memeriksa materinya lewat free_lessons.readable."""
    from app.services import free_lessons

    try:
        user = get_current_user(request, db)
    except HTTPException:
        # Token siswa yang kedaluwarsa harus diperbarui dulu, bukan diperlakukan sebagai tamu
        if request.cookies.get(SESSION_HINT) and not request.headers.get(GUEST_HEADER):
            raise
        return free_lessons.guest()
    try:
        return require_student(request, user, db)
    except HTTPException:
        return free_lessons.guest()


Viewer = Annotated[User, Depends(get_viewer)]
