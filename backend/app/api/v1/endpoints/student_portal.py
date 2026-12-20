"""Student Portal: daftar Student ID, login/logout portal, status siswa."""
from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status

from app.api.deps import CurrentUser, DbSession
from app.api.v1.endpoints.auth import _set_auth_cookies
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.models.enums import UserRole
from app.schemas.student import (
    StudentEmailOut, StudentEnrolledOut, StudentEnrollRequest, StudentLoginRequest, StudentOut, StudentStatus,
)
from app.services import auth_service, mailer, student_portal
from app.services.auth_service import AuthError

router = APIRouter(prefix="/student-portal", tags=["student-portal"])
settings = get_settings()


def set_student_cookie(response: Response, token: str, persistent: bool = True) -> None:
    response.set_cookie(
        student_portal.STUDENT_COOKIE, token,
        max_age=settings.refresh_token_ttl_days * 86400 if persistent else None,
        path="/", httponly=True, secure=settings.cookie_secure, samesite="lax", domain=settings.cookie_domain,
    )


def clear_student_cookie(response: Response) -> None:
    response.delete_cookie(student_portal.STUDENT_COOKIE, path="/", domain=settings.cookie_domain)


@router.get("/me", response_model=StudentStatus)
def me(request: Request, user: CurrentUser, db: DbSession):
    student = student_portal.get_by_user(db, user.id)
    active = student_portal.student_from_token(db, request.cookies.get(student_portal.STUDENT_COOKIE), user.id)
    signed_in = active is not None
    return StudentStatus(
        enrolled=student is not None, signed_in=signed_in,
        access=signed_in or user.role == UserRole.ADMIN or not settings.student_portal_gate,
        student=StudentOut.model_validate(student) if student else None,
    )


@router.post("/enroll", response_model=StudentEnrolledOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.rate_limit_auth)
def enroll(request: Request, response: Response, body: StudentEnrollRequest, user: CurrentUser, db: DbSession,
           background: BackgroundTasks):
    try:
        student = student_portal.enroll(db, user, body.full_name, body.target_level, body.password, ip=client_ip(request))
    except AuthError as e:
        raise HTTPException(status.HTTP_409_CONFLICT, detail={"code": e.code, "message": e.message}) from None
    set_student_cookie(response, student_portal.create_student_token(student))
    out = StudentEnrolledOut.model_validate(student)
    # Student ID dikirim ke email akun di latar belakang, jadi pendaftaran tidak menunggu server email
    if mailer.effective(db)[0] is not None:
        background.add_task(student_portal.send_student_id_email, student.id)
        out.email_to = student_portal.mask_email(user.email)
    return out


@router.post("/send-id-email", response_model=StudentEmailOut)
@limiter.limit("3/hour")
def send_id_email(request: Request, user: CurrentUser, db: DbSession):
    """Kirim ulang Student ID ke email akun (mis. email pertama tidak sampai)."""
    student = student_portal.get_by_user(db, user.id)
    if student is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail={"code": "not_enrolled", "message": "Akun ini belum punya Student ID"})
    subject, text, html = student_portal.student_id_email(student, user.email)
    try:
        mailer.send_configured(db, user.email, subject, text, html)
    except mailer.MailError as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail={"code": "email_unavailable", "message": str(e)}) from None
    return StudentEmailOut(sent_to=student_portal.mask_email(user.email))


@router.post("/login", response_model=StudentOut)
@limiter.limit(settings.rate_limit_auth)
def login(request: Request, response: Response, body: StudentLoginRequest, db: DbSession):
    """Login dengan Student ID + password portal. Sekaligus membuka sesi akun MANABI pemiliknya,
    jadi siswa tidak perlu login dua kali."""
    try:
        student = student_portal.authenticate(db, body.student_id, body.password, ip=client_ip(request))
    except AuthError as e:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail={"code": e.code, "message": e.message}) from None
    access, refresh = auth_service.issue_tokens(db, student.user, request.headers.get("user-agent"))
    _set_auth_cookies(response, access, refresh, persistent=body.remember)
    set_student_cookie(response, student_portal.create_student_token(student), persistent=body.remember)
    return student


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    """Keluar dari Student Portal saja. Sesi akun MANABI tetap."""
    clear_student_cookie(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response
