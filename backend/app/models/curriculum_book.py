"""Buku kurikulum yang dibuka di /about/kurikulum (docs/139). Isinya di object storage, tabel ini hanya metadata.

Isi buku berhak cipta dan repo ini publik, jadi buku diunggah akun official, tidak pernah ditulis di repo."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CurriculumBook(Base):
    __tablename__ = "curriculum_books"
    __table_args__ = (sa.Index("uq_curriculum_books_active_slug", "slug", unique=True, postgresql_where=sa.text("active")),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    title: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    edition: Mapped[str] = mapped_column(sa.String(32), nullable=False)
    active: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True)
    filename: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    storage_backend: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    manifest: Mapped[dict] = mapped_column(JSONB, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


class CurriculumFile(Base):
    """Berkas buku utuh yang bisa diunduh, satu untuk setiap jenis. Berkas baru menggantikan yang lama."""
    __tablename__ = "curriculum_files"

    kind: Mapped[str] = mapped_column(sa.String(16), primary_key=True)
    filename: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    storage_backend: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    key: Mapped[str] = mapped_column(sa.String(512), nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))
    updated_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
