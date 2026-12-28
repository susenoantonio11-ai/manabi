from fastapi import APIRouter, HTTPException, Request, Response, status

from app.api.deps import CurrentUser, DbSession
from app.api.v1.endpoints.auth import clear_auth_cookies
from app.core.rate_limit import limiter
from app.core.security import verify_password
from app.models import UserSettings
from app.models.enums import UserRole
from app.schemas.auth import AccountDelete, UserOut, UserSettingsOut, UserSettingsUpdate
from app.services import audit, student_portal

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("5/minute")
def delete_me(request: Request, response: Response, body: AccountDelete, user: CurrentUser, db: DbSession):
    """Hapus akun milik sendiri untuk selamanya, diminta ulang dengan kata sandi (docs/144).

    Siswa boleh memakai kata sandi akun atau kata sandi ID Siswa, karena banyak yang hanya hafal salah satunya.
    Data miliknya ikut terhapus lewat aturan CASCADE di database. Akun official memegang materi yang dipakai semua
    siswa, jadi tidak bisa dihapus dari sini."""
    if user.role == UserRole.ADMIN or user.viewing:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            {"code": "admin_account", "message": "Akun official tidak bisa dihapus dari sini"})
    student = student_portal.get_by_user(db, user.id)
    if not verify_password(body.password, user.password_hash) and not (
            student and verify_password(body.password, student.password_hash)):
        audit.record(db, "user.delete_failed", user.id)
        db.commit()
        raise HTTPException(status.HTTP_403_FORBIDDEN, {"code": "wrong_password", "message": "Kata sandi salah"})
    db.delete(user)
    audit.record(db, "user.deleted", entity_type="user")
    db.commit()
    clear_auth_cookies(response)


@router.get("/me/settings", response_model=UserSettingsOut)
def get_settings_(user: CurrentUser, db: DbSession):
    if user.settings is None:
        user.settings = UserSettings()
        db.commit()
    return user.settings


@router.patch("/me/settings", response_model=UserSettingsOut)
def update_settings(body: UserSettingsUpdate, user: CurrentUser, db: DbSession):
    if user.settings is None:
        user.settings = UserSettings()
    changes = body.model_dump(exclude_unset=True)
    for k, v in changes.items():
        setattr(user.settings, k, v)
    audit.record(db, "user.settings_updated", user.id, "user_settings", str(user.id), meta={"fields": sorted(changes)})
    db.commit()
    db.refresh(user.settings)
    return user.settings
