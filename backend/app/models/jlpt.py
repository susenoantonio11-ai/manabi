"""Jadwal ujian JLPT yang dikonfigurasi admin (JLPT Hub, /course/jlpt).

Hanya admin yang menambah/menghapus jadwal, dan hanya setelah tanggalnya dicek dari pengumuman resmi
(jlpt.jp / penyelenggara lokal). Tidak ada tanggal yang ditanam di kode: tanpa jadwal, dashboard menampilkan
"Jadwal ujian belum dikonfirmasi"."""
import uuid
from datetime import date

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class JlptExamSession(TimestampMixin, Base):
    __tablename__ = "jlpt_exam_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam_date: Mapped[date] = mapped_column(sa.Date, nullable=False, index=True)
    label: Mapped[str] = mapped_column(sa.String(120), nullable=False)  # mis. "JLPT Juli 2027"
    levels: Mapped[list[int]] = mapped_column(ARRAY(sa.SmallInteger), nullable=False)  # level diujikan, 1 = N1 .. 5 = N5
    source_url: Mapped[str | None] = mapped_column(sa.String(500))  # pengumuman resmi tempat tanggal dicek
    note: Mapped[str | None] = mapped_column(sa.String(300))
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
