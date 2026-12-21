"""Program belajar: paket resmi (harga/durasi) dan enrollment siswa.

Satu akun punya paling banyak satu Student ID (student_accounts) dan boleh punya banyak enrollment.
Student ID hanya diterbitkan saat enrollment pertama berstatus active (services/enrollment.py)."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin
from app.models.enums import EnrollmentStatus, str_enum

# Status yang dianggap "masih berjalan": satu akun hanya boleh punya satu per program.
OPEN_STATUSES = (EnrollmentStatus.PENDING, EnrollmentStatus.PAYMENT_PENDING, EnrollmentStatus.ACTIVE)


class ProgramPackage(TimestampMixin, Base):
    """Paket/durasi resmi sebuah program. Diisi admin dari data resmi; kosong = program tanpa biaya.
    price_idr NULL atau 0 berarti tidak berbayar."""
    __tablename__ = "program_packages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    program: Mapped[str] = mapped_column(sa.String(32), nullable=False, index=True)
    name: Mapped[str] = mapped_column(sa.String(120), nullable=False)
    duration_days: Mapped[int | None] = mapped_column(sa.Integer)
    price_idr: Mapped[int | None] = mapped_column(sa.Integer)
    facilities: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]")
    is_active: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True, server_default=sa.true())
    sort_order: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")

    __table_args__ = (
        sa.CheckConstraint("price_idr IS NULL OR price_idr >= 0", name="price_non_negative"),
        sa.CheckConstraint("duration_days IS NULL OR duration_days > 0", name="duration_positive"),
    )


class Enrollment(TimestampMixin, Base):
    __tablename__ = "enrollments"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    program: Mapped[str] = mapped_column(sa.String(32), nullable=False)
    package_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("program_packages.id", ondelete="SET NULL"))
    level: Mapped[str | None] = mapped_column(sa.String(2))
    status: Mapped[EnrollmentStatus] = mapped_column(str_enum(EnrollmentStatus, "enrollment_status"), nullable=False)
    # Salinan harga saat konfirmasi, agar perubahan harga paket tidak mengubah enrollment lama
    price_idr: Mapped[int | None] = mapped_column(sa.Integer)
    activated_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))

    __table_args__ = (
        sa.CheckConstraint("level IS NULL OR level IN ('N5','N4','N3','N2','N1')", name="level_values"),
        # Retry/klik ganda tidak boleh membuat enrollment ganda untuk program yang sama
        sa.Index("uq_enrollments_user_program_open", "user_id", "program", unique=True,
                 postgresql_where=sa.text("status IN ('pending','payment_pending','active')")),
    )
