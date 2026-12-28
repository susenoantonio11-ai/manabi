import uuid

from fastapi import APIRouter, HTTPException, Request, Response, status

from app.api.deps import ACCESS_COOKIE, REFRESH_COOKIE, SESSION_HINT, VIEW_COOKIE, CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.models.enums import UserRole
from app.schemas.auth import AccountUpdate, DeviceOut, LoginRequest, PasswordChange, RegisterRequest, UserOut, ViewIn
from app.services import auth_service
from app.services.auth_service import AuthError

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()
SESSION_HINT_COOKIE = SESSION_HINT


def _set_auth_cookies(response: Response, access: str, refresh: str, persistent: bool = True) -> None:
    """persistent=False ("Ingat saya" tidak dicentang): refresh & hint jadi cookie sesi tanpa
    max_age, sehingga hilang saat browser ditutup. Token refresh di DB tetap punya TTL normal."""
    common = {"httponly": True, "secure": settings.cookie_secure, "samesite": "lax", "domain": settings.cookie_domain}
    long_age = settings.refresh_token_ttl_days * 86400 if persistent else None
    response.set_cookie(ACCESS_COOKIE, access, max_age=settings.access_token_ttl_minutes * 60, path="/", **common)
    # Refresh token hanya dikirim ke endpoint auth
    response.set_cookie(REFRESH_COOKIE, refresh, max_age=long_age, path=f"{settings.api_v1_prefix}/auth", **common)
    # Penanda sesi tanpa rahasia, agar proxy Next.js bisa melakukan pengecekan optimistis
    # walau access token sudah kedaluwarsa. Bukan bukti autentikasi. Nilai "s" = sesi tidak diingat,
    # dibaca saat refresh agar rotasi token mempertahankan pilihan "Ingat saya".
    response.set_cookie(SESSION_HINT_COOKIE, "1" if persistent else "s", max_age=long_age, path="/", **common)


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE, path="/", domain=settings.cookie_domain)
    response.delete_cookie(REFRESH_COOKIE, path=f"{settings.api_v1_prefix}/auth", domain=settings.cookie_domain)
    response.delete_cookie(SESSION_HINT_COOKIE, path="/", domain=settings.cookie_domain)
    # Keluar akun = keluar Student Portal juga
    response.delete_cookie("manabi_student", path="/", domain=settings.cookie_domain)
    response.delete_cookie(VIEW_COOKIE, path="/", domain=settings.cookie_domain)


def _err(e: AuthError, code: int = status.HTTP_401_UNAUTHORIZED) -> HTTPException:
    return HTTPException(code, detail={"code": e.code, "message": e.message})


def _ip(request: Request) -> str | None:
    return client_ip(request)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.rate_limit_auth)
def register(request: Request, response: Response, body: RegisterRequest, db: DbSession):
    try:
        user = auth_service.register_user(db, body.email, body.password, body.display_name, ip=_ip(request))
    except AuthError as e:
        raise _err(e, status.HTTP_409_CONFLICT) from None
    access, refresh = auth_service.issue_tokens(db, user, request.headers.get("user-agent"))
    _set_auth_cookies(response, access, refresh)
    return user


@router.post("/login", response_model=UserOut)
@limiter.limit(settings.rate_limit_auth)
def login(request: Request, response: Response, body: LoginRequest, db: DbSession):
    try:
        user = auth_service.authenticate(db, body.email, body.password, ip=_ip(request))
    except AuthError as e:
        raise _err(e) from None
    access, refresh = auth_service.issue_tokens(db, user, request.headers.get("user-agent"))
    _set_auth_cookies(response, access, refresh, persistent=body.remember)
    return user


@router.post("/refresh", response_model=UserOut)
@limiter.limit("30/minute")
def refresh(request: Request, response: Response, db: DbSession):
    token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail={"code": "no_refresh", "message": "Sesi tidak ditemukan"})
    try:
        user, access, new_refresh = auth_service.rotate_refresh_token(db, token, request.headers.get("user-agent"))
    except AuthError as e:
        clear_auth_cookies(response)
        raise _err(e) from None
    _set_auth_cookies(response, access, new_refresh, persistent=request.cookies.get(SESSION_HINT_COOKIE) != "s")
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: DbSession):
    auth_service.revoke_refresh_token(db, request.cookies.get(REFRESH_COOKIE))
    clear_auth_cookies(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/session", response_model=UserOut)
def session(user: CurrentUser):
    return user


# ------------------------------------------------------------------ akun sendiri (docs/172)
# Di bawah /auth karena cookie refresh, penanda perangkat yang sedang dipakai, hanya dikirim ke sini.

_ACCOUNT_ERRORS = {"wrong_password": status.HTTP_403_FORBIDDEN, "email_taken": status.HTTP_409_CONFLICT}


@router.patch("/account", response_model=UserOut)
@limiter.limit("10/minute")
def update_account(request: Request, body: AccountUpdate, user: CurrentUser, db: DbSession):
    try:
        auth_service.update_account(db, user, body.display_name, body.email, body.password)
    except AuthError as e:
        raise _err(e, _ACCOUNT_ERRORS[e.code]) from None
    return user


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("5/minute")
def change_password(request: Request, body: PasswordChange, user: CurrentUser, db: DbSession):
    try:
        auth_service.change_password(db, user, body.current, body.new, request.cookies.get(REFRESH_COOKIE))
    except AuthError as e:
        raise _err(e, _ACCOUNT_ERRORS[e.code]) from None


@router.get("/devices", response_model=list[DeviceOut])
def devices(request: Request, user: CurrentUser, db: DbSession):
    return auth_service.devices(db, user, request.cookies.get(REFRESH_COOKIE))


@router.delete("/devices", response_model=list[DeviceOut])
def sign_out_others(request: Request, user: CurrentUser, db: DbSession, only: uuid.UUID | None = None):
    """Tanpa `only` = semua perangkat selain yang sedang dipakai."""
    token = request.cookies.get(REFRESH_COOKIE)
    auth_service.sign_out_devices(db, user, token, only)
    return auth_service.devices(db, user, token)


@router.post("/view", status_code=status.HTTP_204_NO_CONTENT)
def view_as_student(body: ViewIn, response: Response, user: CurrentUser):
    """Akun official melihat situs dengan hak siswa. Cookie-nya hilang saat browser ditutup atau akun keluar."""
    if user.role != UserRole.ADMIN and not user.viewing:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail={"code": "admin_required", "message": "Admin access required"})
    if body.on:
        response.set_cookie(VIEW_COOKIE, "student", path="/", httponly=True, secure=settings.cookie_secure, samesite="lax", domain=settings.cookie_domain)
    else:
        response.delete_cookie(VIEW_COOKIE, path="/", domain=settings.cookie_domain)
