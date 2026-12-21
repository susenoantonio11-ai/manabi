"""Pilih Program Belajar + enrollment. Katalog publik, enrollment butuh sesi akun."""
import uuid

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status

from app.api.deps import CurrentUser, DbSession
from app.api.v1.endpoints.student_portal import set_student_cookie
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.models.enums import EnrollmentStatus
from app.schemas.enrollment import (
    EnrollmentOut, EnrollRequest, EnrollResult, MyEnrollments, PackageOut, ProgramOut,
)
from app.schemas.student import StudentOut
from app.services import enrollment as svc
from app.services import mailer, student_portal

router = APIRouter(prefix="/programs", tags=["programs"])
settings = get_settings()


def _err(e: svc.EnrollmentError) -> HTTPException:
    return HTTPException(e.status, detail={"code": e.code, "message": e.message})


@router.get("", response_model=list[ProgramOut])
def catalog(db: DbSession):
    """Katalog program publik (tanpa login). Paket/harga hanya dari tabel program_packages."""
    packages = svc.active_packages(db)
    out = []
    for p in svc.PROGRAMS.values():
        pk = [PackageOut.model_validate(x).model_copy(update={"is_paid": (x.price_idr or 0) > 0})
              for x in packages if x.program == p.slug]
        out.append(ProgramOut(slug=p.slug, category=p.category, has_levels=p.has_levels, packages=pk))
    return out


@router.get("/enrollments", response_model=MyEnrollments)
def my_enrollments(user: CurrentUser, db: DbSession):
    items = svc.list_for_user(db, user.id)
    student = student_portal.get_by_user(db, user.id)
    return MyEnrollments(
        enrollments=[EnrollmentOut.model_validate(e) for e in items],
        student=StudentOut.model_validate(student) if student else None,
        has_active=any(e.status == EnrollmentStatus.ACTIVE for e in items),
    )


@router.post("/enroll", response_model=EnrollResult)
@limiter.limit(settings.rate_limit_auth)
def enroll(request: Request, response: Response, body: EnrollRequest, user: CurrentUser, db: DbSession,
           background: BackgroundTasks):
    had_student = student_portal.get_by_user(db, user.id) is not None
    try:
        e, student, created = svc.enroll(
            db, user, program=body.program, package_id=body.package_id, level=body.level,
            full_name=body.full_name, target_level=body.target_level, password=body.password, ip=client_ip(request))
    except svc.EnrollmentError as err:
        raise _err(err) from None
    student_created = student is not None and not had_student
    out = EnrollResult(enrollment=EnrollmentOut.model_validate(e), created=created,
                       student=StudentOut.model_validate(student) if student else None, student_created=student_created)
    if student_created:
        # Siswa baru langsung masuk sesi Student Portal, tidak perlu login kedua kali
        set_student_cookie(response, student_portal.create_student_token(student))
        if mailer.effective(db)[0] is not None:
            background.add_task(student_portal.send_student_id_email, student.id)
            out.email_to = student_portal.mask_email(user.email)
    response.status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return out


@router.post("/enrollments/{enrollment_id}/cancel", response_model=EnrollmentOut)
def cancel(request: Request, enrollment_id: uuid.UUID, user: CurrentUser, db: DbSession):
    try:
        return svc.cancel(db, user, enrollment_id, ip=client_ip(request))
    except svc.EnrollmentError as err:
        raise _err(err) from None
