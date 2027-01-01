import uuid

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status

from app.api.deps import ACCESS_COOKIE, REFRESH_COOKIE, SESSION_HINT, VIEW_COOKIE, AdminUser, CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.models.enums import UserRole
from app.models import StudentAccount, User
from app.schemas.auth import (
    AccountUpdate, DeviceOut, LoginOptions, LoginRequest, PasswordChange, RegisterRequest, ResetPassword, ResetRequest, SecondStepRequest,
    TotpBackup, TotpBegin, TotpConfirm, TotpOff, TotpSetup, TotpStatus, UserOut, ViewIn,
)
from app.services import auth_service, captcha, login_guard, mailer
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
    return HTTPException(_CODES.get(e.code, code), detail={"code": e.code, "message": e.message})


_CODES = {"too_many_attempts": status.HTTP_429_TOO_MANY_REQUESTS}


def check_captcha(db: DbSession, token: str | None, request: Request) -> None:
    try:
        captcha.check(db, token, _ip(request))
    except captcha.CaptchaError as e:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail={"code": e.code, "message": e.message}) from None


def need_second_step(db: DbSession, user: User, student: StudentAccount | None = None) -> None:
    """Akun official yang memasang kode kedua belum masuk sebelum kodenya benar (docs/235)."""
    if login_guard.has_second_step(db, user):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail={
            "code": "second_step", "message": "Masuk lewat situs MANABI dengan kode dari aplikasi authenticator.", "ticket": login_guard.ticket(user, student)})


def _ip(request: Request) -> str | None:
    return client_ip(request)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.rate_limit_auth)
def register(request: Request, response: Response, body: RegisterRequest, db: DbSession):
    check_captcha(db, body.captcha, request)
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
    check_captcha(db, body.captcha, request)
    try:
        user = auth_service.authenticate(db, body.email, body.password, ip=_ip(request))
    except AuthError as e:
        raise _err(e) from None
    need_second_step(db, user)
    access, refresh = auth_service.issue_tokens(db, user, request.headers.get("user-agent"))
    _set_auth_cookies(response, access, refresh, persistent=body.remember)
    return user


@router.post("/second-step", response_model=UserOut)
@limiter.limit(settings.rate_limit_auth)
def second_step(request: Request, response: Response, body: SecondStepRequest, db: DbSession):
    from app.api.v1.endpoints.student_portal import set_student_cookie
    from app.services.student_portal import create_student_token

    try:
        user, student = login_guard.second_step(db, body.ticket, body.code)
    except AuthError as e:
        raise _err(e) from None
    access, refresh = auth_service.issue_tokens(db, user, request.headers.get("user-agent"))
    _set_auth_cookies(response, access, refresh, persistent=body.remember)
    if student:
        set_student_cookie(response, create_student_token(student), persistent=body.remember)
    return user


@router.get("/options", response_model=LoginOptions)
def options(db: DbSession):
    pair = captcha.keys(db)
    return LoginOptions(captcha=pair[0] if pair else None, reset_email=mailer.effective(db)[0] is not None)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("5/hour")
def forgot_password(request: Request, body: ResetRequest, db: DbSession, jobs: BackgroundTasks):
    """Jawabannya selalu sama, ada atau tidak ada akunnya."""
    check_captcha(db, body.captcha, request)
    if mailer.effective(db)[0] is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail={"code": "email_unavailable", "message": "Email pengirim belum diatur."})
    jobs.add_task(login_guard.send_reset, body.identifier)
    return {"sent": True}


@router.post("/reset-password", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(settings.rate_limit_auth)
def reset_password(request: Request, body: ResetPassword, db: DbSession):
    try:
        login_guard.reset(db, body.token, body.new)
    except AuthError as e:
        raise _err(e, status.HTTP_410_GONE) from None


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


@router.get("/totp", response_model=TotpStatus)
def totp_status(user: AdminUser, db: DbSession):
    return login_guard.status(db, user)


@router.post("/totp/begin", response_model=TotpSetup)
@limiter.limit("5/minute")
def totp_begin(request: Request, body: TotpBegin, user: AdminUser, db: DbSession):
    try:
        return login_guard.begin(db, user, body.password)
    except AuthError as e:
        raise _err(e, _ACCOUNT_ERRORS.get(e.code, status.HTTP_409_CONFLICT)) from None


@router.post("/totp/confirm", response_model=TotpBackup)
@limiter.limit("10/minute")
def totp_confirm(request: Request, body: TotpConfirm, user: AdminUser, db: DbSession):
    try:
        return TotpBackup(codes=login_guard.confirm(db, user, body.code, request.cookies.get(REFRESH_COOKIE)))
    except AuthError as e:
        raise _err(e, status.HTTP_409_CONFLICT) from None


@router.post("/totp/off", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("5/minute")
def totp_off(request: Request, body: TotpOff, user: AdminUser, db: DbSession):
    try:
        login_guard.turn_off(db, user, body.password, body.code)
    except AuthError as e:
        raise _err(e, _ACCOUNT_ERRORS.get(e.code, status.HTTP_409_CONFLICT)) from None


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
