"""Video halaman yang diganti akun official (docs/106): video demo JLPT dan video panduan kelas.

Isi berkas ada di object storage, tabel ini hanya metadata. Satu tempat (slot) paling banyak punya satu baris aktif,
baris lain adalah versi lama yang bisa dipakai lagi. Tanpa baris aktif, halaman memakai video bawaan."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PageVideo(Base):
    __tablename__ = "page_videos"
    __table_args__ = (sa.Index("uq_page_videos_active_slot", "slot", unique=True, postgresql_where=sa.text("active")),
                      sa.Index("ix_page_videos_slot", "slot"))

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slot: Mapped[str] = mapped_column(sa.String(40), nullable=False)
    active: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True)
    filename: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    size_bytes: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    width: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    height: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    duration: Mapped[float] = mapped_column(sa.Float, nullable=False)
    storage_backend: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    video_key: Mapped[str] = mapped_column(sa.String(512), nullable=False, unique=True)
    poster_key: Mapped[str] = mapped_column(sa.String(512), nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
