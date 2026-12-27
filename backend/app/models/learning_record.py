"""Catatan My Learning (docs/136): waktu di halaman belajar untuk absensi, tautan rapor, dan sertifikat kelulusan yang sudah terbit."""
import uuid
from datetime import date, datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class StudyPresence(Base):
    """Satu rentang waktu siswa aktif di halaman belajar, diperpanjang setiap menit selama halamannya dipakai."""
    __tablename__ = "study_presence"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    activity: Mapped[str] = mapped_column(sa.String(16), nullable=False, comment="class | practice | exam | listening | cards")
    started_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)
    last_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)

    __table_args__ = (sa.Index("ix_study_presence_user_last", "user_id", "last_at"),)


class ClassStart(Base):
    """Kelas yang pernah dibuka siswa. Halaman programnya memakai ini untuk memilih "Start learning" atau "Lanjutkan belajar"."""
    __tablename__ = "class_starts"

    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    course: Mapped[str] = mapped_column(sa.String(16), primary_key=True, comment="grammar")
    started_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now())


class ReportShare(Base):
    """Kode tautan rapor. Satu siswa satu kode, dihapus saat siswa mematikan tautannya."""
    __tablename__ = "report_shares"

    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    code: Mapped[str] = mapped_column(sa.String(32), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


class Certificate(Base):
    """Sertifikat kelulusan satu program. Isinya disalin saat terbit, jadi tidak berubah walau siswa terus belajar."""
    __tablename__ = "certificates"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    serial: Mapped[int] = mapped_column(sa.BigInteger, sa.Identity(), nullable=False, unique=True)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    enrollment_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("enrollments.id", ondelete="CASCADE"), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(sa.String(32), nullable=False, unique=True)
    issued_on: Mapped[date] = mapped_column(sa.Date, nullable=False)
    birth_date: Mapped[date | None] = mapped_column(sa.Date, comment="Diisi siswa, hanya dicetak di sertifikatnya sendiri")
    content: Mapped[dict] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
