"""Buku soal: satu PDF besar (sampai ribuan halaman) atau satu paket soal, dengan isi yang disimpan terenkripsi.

PDF dipecah menjadi beberapa Document (documents.exam_book_id, part_no), jadi pembacaan, tinjauan, dan penyimpanan ke
Question Bank memakai alur import yang sama. Lihat docs/104.
"""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class ExamBook(TimestampMixin, Base):
    __tablename__ = "exam_books"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(sa.String(160), nullable=False)
    program: Mapped[str] = mapped_column(sa.String(8), nullable=False, default="jft", server_default="jft")
    kind: Mapped[str] = mapped_column(sa.String(8), nullable=False, default="pdf", server_default="pdf",
                                      comment="pdf = buku yang dibaca per bagian, pack = paket soal siap pakai (ZIP)")
    original_filename: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    sha256: Mapped[str | None] = mapped_column(sa.String(64))
    storage_backend: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    storage_key: Mapped[str | None] = mapped_column(sa.String(512), comment="Berkas asli terenkripsi")
    upload_keys: Mapped[list] = mapped_column(sa.JSON, nullable=False, default=list,
                                              comment="Potongan unggahan yang belum dienkripsi, dikosongkan setelah diproses")
    page_count: Mapped[int | None] = mapped_column(sa.Integer)
    folder_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("media_folders.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False, default="preparing", server_default="preparing",
                                        comment="preparing | ready | failed")
    error_message: Mapped[str | None] = mapped_column(sa.String(500))
    use_ai: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False, server_default=sa.false())
    credits: Mapped[list] = mapped_column(sa.JSON, nullable=False, default=list, server_default="[]",
                                          comment="Kredit suara dan gambar yang wajib ditampilkan di ruang simulasi")
    read_until: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0",
                                            comment="Bagian sampai nomor ini boleh dibaca. 0 = berhenti")
    rights_confirmed_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), comment="Soal yang sudah disetujui boleh dipakai simulasi siswa sejak waktu ini")

    __table_args__ = (sa.UniqueConstraint("owner_id", "sha256", name="uq_exam_books_owner_sha256"),)
