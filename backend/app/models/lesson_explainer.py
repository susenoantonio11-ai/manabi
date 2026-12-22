"""Naskah video pembahasan マナビ先生 (Kelas Virtual, docs/60). Satu baris = satu materi + satu mode, tiga bahasa.

Naskah ditulis AI sekali dari materi dan Question Bank, disimpan di sini, lalu diputar berulang tanpa token.
Siswa hanya menerima baris berstatus approved. `source` adalah salinan materi saat naskah dibuat: papan tulis
di pemutar mengambil pola, contoh kalimat, soal dan kunci dari salinan ini, bukan dari tulisan AI."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin

MODES = ("quick", "steps", "deep")
STATUSES = ("generating", "review", "approved", "rejected", "failed", "archived")


class LessonExplainer(TimestampMixin, Base):
    __tablename__ = "lesson_explainers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_key: Mapped[str] = mapped_column(sa.String(160), nullable=False, index=True,
                                            comment="grammar:<id> | question:<id> | choukai:<id> | kanji:<huruf> | lesson:<id> | article:<id>")
    title: Mapped[str] = mapped_column(sa.String(200), nullable=False)
    mode: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False, default="generating")
    source: Mapped[dict] = mapped_column(JSONB, nullable=False, comment="Salinan materi + soal Question Bank yang dipakai")
    source_hash: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    scenes: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]")
    error: Mapped[str | None] = mapped_column(sa.Text)
    model: Mapped[str | None] = mapped_column(sa.String(120))
    tokens_in: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")
    tokens_out: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")
    prompt_version: Mapped[str | None] = mapped_column(sa.String(40))
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))
    review_note: Mapped[str | None] = mapped_column(sa.Text)

    __table_args__ = (
        sa.CheckConstraint("mode IN ('quick', 'steps', 'deep')", name="mode_valid"),
        sa.CheckConstraint("status IN ('generating', 'review', 'approved', 'rejected', 'failed', 'archived')",
                           name="status_valid"),
        # Hanya satu naskah yang tayang per materi dan mode
        sa.Index("uq_lesson_explainers_live", "target_key", "mode", unique=True,
                 postgresql_where=sa.text("status = 'approved'")),
    )
