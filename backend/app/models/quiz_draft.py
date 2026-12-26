"""Kuis yang ditulis di Tambah Materi dengan bantuan AI (docs/131): draf, tinjauan, lalu terbit ke Question Bank.

Soalnya tetap di `items` sampai diterbitkan, jadi soal yang belum diperiksa tidak pernah masuk Question Bank dan tidak
pernah terlihat siswa."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin

STATUSES = ("writing", "draft", "failed", "published", "withdrawn")


class QuizDraft(TimestampMixin, Base):
    __tablename__ = "quiz_drafts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(sa.String(120), nullable=False)
    exam: Mapped[str] = mapped_column(sa.String(8), nullable=False, comment="jlpt | jft")
    jlpt_level: Mapped[int] = mapped_column(sa.SmallInteger, nullable=False)
    category: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    kinds: Mapped[list] = mapped_column(JSONB, nullable=False, comment="Jenis soal yang diminta")
    topic: Mapped[str] = mapped_column(sa.String(200), nullable=False, default="", server_default="")
    source_text: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="", comment="Bahan yang ditempel guru atau isi materi")
    source_material_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("learning_materials.id", ondelete="SET NULL"))
    difficulty: Mapped[int] = mapped_column(sa.SmallInteger, nullable=False, default=3, server_default="3")
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    wanted: Mapped[int] = mapped_column(sa.SmallInteger, nullable=False, default=0, server_default="0", comment="Jumlah soal yang dituju saat AI menulis")
    voicing: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False, server_default=sa.false(), comment="Audio soal mendengar sedang dibuat")
    error: Mapped[str | None] = mapped_column(sa.Text)
    items: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]")
    model: Mapped[str | None] = mapped_column(sa.String(64))
    record_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("question_bank_records.id", ondelete="SET NULL"))
    book_key: Mapped[str | None] = mapped_column(sa.String(40), unique=True, comment="Soal dari buku kurikulum, misalnya bunpou-n4:3 (docs/144). Tidak dipakai di simulasi")
    published_at: Mapped[sa.DateTime | None] = mapped_column(sa.DateTime(timezone=True))

    __table_args__ = (
        sa.CheckConstraint("status IN ('writing', 'draft', 'failed', 'published', 'withdrawn')", name="status_valid"),
        sa.CheckConstraint("exam IN ('jlpt', 'jft')", name="exam_valid"),
        sa.CheckConstraint("jlpt_level BETWEEN 1 AND 5", name="level_valid"),
        sa.CheckConstraint("difficulty BETWEEN 1 AND 5", name="difficulty_valid"),
    )
