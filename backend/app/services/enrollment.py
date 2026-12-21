"""Pemilihan program dan enrollment (paket Program Selection 2026-12-21).

Alur: pilih program -> (paket/durasi bila ada) -> lengkapi data -> konfirmasi. Bila paket berbayar,
enrollment menunggu pembayaran terverifikasi server-side (belum ada provider: status payment_pending).
Bila tidak berbayar (keputusan user 2026-12-21: tanpa biaya dulu), enrollment langsung active dan
Student ID diterbitkan di transaksi yang sama. Semua identitas dibaca dari sesi, bukan dari browser."""
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import Enrollment, ProgramPackage, StudentAccount, User
from app.models.enrollment import OPEN_STATUSES
from app.models.enums import EnrollmentStatus
from app.services import audit, student_portal

LEVELS = ("N5", "N4", "N3", "N2", "N1")


@dataclass(frozen=True)
class Program:
    slug: str
    category: str  # exam | skill | pro
    has_levels: bool


# Program yang benar-benar tersedia sebagai modul di aplikasi. Nama/deskripsi tampilan ada di frontend
# (lib/programs.ts, ikut bahasa). "Paket Lengkap" tidak ada karena belum ada bundling resmi.
PROGRAMS: dict[str, Program] = {p.slug: p for p in (
    Program("jlpt", "exam", True),
    Program("daily", "skill", False),
    Program("jft", "exam", False),
    Program("business", "pro", False),
    Program("kanji", "skill", True),
)}


class EnrollmentError(Exception):
    def __init__(self, code: str, message: str, status: int = 400):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status


def active_packages(db: Session) -> list[ProgramPackage]:
    return list(db.scalars(select(ProgramPackage).where(ProgramPackage.is_active.is_(True))
                           .order_by(ProgramPackage.program, ProgramPackage.sort_order, ProgramPackage.name)))


def list_for_user(db: Session, user_id: uuid.UUID) -> list[Enrollment]:
    expire_due(db, user_id)
    return list(db.scalars(select(Enrollment).where(Enrollment.user_id == user_id).order_by(Enrollment.created_at.desc())))


def expire_due(db: Session, user_id: uuid.UUID) -> None:
    """Enrollment aktif yang masa berlakunya lewat menjadi expired (dicatat di audit)."""
    now = datetime.now(UTC)
    due = db.scalars(select(Enrollment).where(
        Enrollment.user_id == user_id, Enrollment.status == EnrollmentStatus.ACTIVE,
        Enrollment.expires_at.is_not(None), Enrollment.expires_at <= now)).all()
    for e in due:
        e.status = EnrollmentStatus.EXPIRED
        audit.record(db, "enrollment.expired", user_id, "enrollment", str(e.id), meta={"program": e.program})
    if due:
        db.commit()


def has_active(db: Session, user_id: uuid.UUID) -> bool:
    now = datetime.now(UTC)
    return db.scalar(select(Enrollment.id).where(
        Enrollment.user_id == user_id, Enrollment.status == EnrollmentStatus.ACTIVE,
        or_(Enrollment.expires_at.is_(None), Enrollment.expires_at > now)).limit(1)) is not None


def _open_enrollment(db: Session, user_id: uuid.UUID, program: str) -> Enrollment | None:
    return db.scalar(select(Enrollment).where(
        Enrollment.user_id == user_id, Enrollment.program == program, Enrollment.status.in_(OPEN_STATUSES)))


def enroll(db: Session, user: User, *, program: str, package_id: uuid.UUID | None, level: str | None,
           full_name: str | None, target_level: str | None, password: str | None,
           ip: str | None = None) -> tuple[Enrollment, StudentAccount | None, bool]:
    """Kembalikan (enrollment, student, created). Idempoten: enrollment yang masih berjalan untuk program
    yang sama dikembalikan apa adanya (created=False), tidak dibuat ganda."""
    spec = PROGRAMS.get(program)
    if spec is None:
        raise EnrollmentError("program_not_found", "Program tidak tersedia", 404)
    if level is not None and (not spec.has_levels or level not in LEVELS):
        raise EnrollmentError("invalid_level", "Level tidak sesuai program", 422)

    existing = _open_enrollment(db, user.id, program)
    if existing is not None:
        return existing, student_portal.get_by_user(db, user.id), False

    package = None
    if package_id is not None:
        package = db.get(ProgramPackage, package_id)
        if package is None or not package.is_active or package.program != program:
            raise EnrollmentError("package_not_found", "Paket tidak tersedia untuk program ini", 404)
    elif db.scalar(select(ProgramPackage.id).where(ProgramPackage.program == program,
                                                  ProgramPackage.is_active.is_(True)).limit(1)) is not None:
        raise EnrollmentError("package_required", "Pilih paket atau durasi program terlebih dahulu", 422)

    paid = package is not None and (package.price_idr or 0) > 0
    student = student_portal.get_by_user(db, user.id)
    now = datetime.now(UTC)
    if not paid and student is None:
        # Student ID pertama terbit bersama enrollment aktif pertama: data siswa wajib lengkap
        if not full_name or target_level not in LEVELS or not password:
            raise EnrollmentError("student_data_required", "Lengkapi nama, target level, dan password Student ID", 422)

    enrollment = Enrollment(
        user_id=user.id, program=program, package_id=package.id if package else None, level=level,
        price_idr=package.price_idr if package else None,
        status=EnrollmentStatus.PAYMENT_PENDING if paid else EnrollmentStatus.ACTIVE,
        activated_at=None if paid else now,
        expires_at=(now + timedelta(days=package.duration_days)) if (package and package.duration_days and not paid) else None,
    )
    try:
        db.add(enrollment)
        db.flush()
        created_student = False
        if not paid and student is None:
            student = StudentAccount(
                user_id=user.id, student_id=student_portal.new_student_id(db), full_name=full_name,
                target_level=target_level, password_hash=hash_password(password), last_login_at=now,
            )
            db.add(student)
            db.flush()
            created_student = True
        audit.record(db, "enrollment.create", user.id, "enrollment", str(enrollment.id), ip=ip,
                     meta={"program": program, "status": enrollment.status.value, "package": str(package_id) if package_id else None})
        if created_student:
            audit.record(db, "student.enroll", user.id, "student_account", student.student_id, ip=ip,
                         meta={"via": "enrollment", "program": program})
        db.commit()
    except IntegrityError:
        # Permintaan paralel (klik ganda/retry) sudah membuat enrollment yang sama: kembalikan itu
        db.rollback()
        existing = _open_enrollment(db, user.id, program)
        if existing is None:
            raise
        return existing, student_portal.get_by_user(db, user.id), False
    db.refresh(enrollment)
    if student is not None:
        db.refresh(student)
    return enrollment, student, True


def cancel(db: Session, user: User, enrollment_id: uuid.UUID, ip: str | None = None) -> Enrollment:
    """Siswa hanya boleh membatalkan enrollment yang belum aktif (menunggu pembayaran/verifikasi)."""
    e = db.get(Enrollment, enrollment_id)
    if e is None or e.user_id != user.id:
        raise EnrollmentError("enrollment_not_found", "Enrollment tidak ditemukan", 404)
    if e.status not in (EnrollmentStatus.PENDING, EnrollmentStatus.PAYMENT_PENDING):
        raise EnrollmentError("not_cancellable", "Enrollment ini tidak dapat dibatalkan", 409)
    e.status = EnrollmentStatus.CANCELLED
    e.cancelled_at = datetime.now(UTC)
    audit.record(db, "enrollment.cancel", user.id, "enrollment", str(e.id), ip=ip, meta={"program": e.program})
    db.commit()
    db.refresh(e)
    return e
