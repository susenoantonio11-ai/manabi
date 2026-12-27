"""My Learning: rapor, kemajuan program, dan sertifikat siswa, plus halaman periksa keaslian yang terbuka tanpa login."""
from typing import Literal

from fastapi import APIRouter, Path, Query, Request, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.rate_limit import limiter
from app.schemas import my_learning as schema
from app.services import my_learning as svc

router = APIRouter(prefix="/my-learning", tags=["my-learning"])
# Milik akun yang masuk, tanpa menunggu login ID Siswa
open_router = APIRouter(prefix="/my-learning", tags=["my-learning"])
public_router = APIRouter(prefix="/verify", tags=["my-learning"])

MONTH = r"^20\d{2}-(0[1-9]|1[0-2])$"


@router.get("", response_model=schema.MyLearning)
def overview(user: CurrentUser, db: DbSession):
    return svc.overview(db, user)


@router.get("/report", response_model=schema.Report)
def report(user: CurrentUser, db: DbSession, month: str = Query(pattern=MONTH)):
    f = svc.load(db, user)
    return svc.full_report(db, f, svc.checked_month(f, month))


@router.get("/attendance", response_model=schema.Attendance)
def attendance(user: CurrentUser, db: DbSession):
    return svc.attendance(db, user)


@router.post("/presence", status_code=status.HTTP_204_NO_CONTENT)
def presence(body: schema.PresenceIn, user: CurrentUser, db: DbSession):
    svc.ping(db, user, body.activity, body.course)


@open_router.get("/classes/{course}", response_model=schema.ClassEntry)
def class_entry(course: Literal["grammar"], user: CurrentUser, db: DbSession):
    """Untuk halaman program yang terbuka bagi semua orang, jadi tidak menunggu login ID Siswa."""
    return svc.class_entry(db, user, course)


@router.get("/students", response_model=list[schema.Student])
def students(_: AdminUser, db: DbSession):
    return svc.students(db)


@router.get("/students/{student_id}/attendance", response_model=schema.Attendance)
def student_attendance(_: AdminUser, db: DbSession, student_id: str = Path(max_length=20)):
    return svc.student_attendance(db, student_id)


@router.put("/share", response_model=schema.ShareOut)
def share(body: schema.ShareIn, user: CurrentUser, db: DbSession):
    return svc.set_share(db, user, body.on)


@router.post("/certificates", response_model=schema.CertificateOut, status_code=status.HTTP_201_CREATED)
def certificate(body: schema.CertificateIn, user: CurrentUser, db: DbSession):
    return svc.issue(db, user, body)


@public_router.get("/reports/{code}", response_model=schema.PublicReport)
@limiter.limit("30/minute")
def shared_report(request: Request, db: DbSession, code: str = Path(max_length=32), month: str | None = Query(default=None, pattern=MONTH)):
    return svc.shared_report(db, code, month)


@public_router.get("/certificates/{code}", response_model=schema.CertificateOut)
@limiter.limit("30/minute")
def public_certificate(request: Request, db: DbSession, code: str = Path(max_length=32)):
    return svc.public_certificate(db, code)
