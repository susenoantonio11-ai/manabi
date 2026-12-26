"""Draf penjelasan jawaban untuk soal yang belum punya penjelasan (docs/134). Siswa tidak melihatnya sebelum disetujui admin."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class ExplanationDraft(TimestampMixin, Base):
    __tablename__ = "explanation_drafts"

    question_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    fingerprint: Mapped[str] = mapped_column(sa.String(64), nullable=False, default="", server_default="", comment="Isi dan kunci soal saat draf ditulis")
    content: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}", comment="explanation_id, option_notes, key_point, translation_id")
    key_check: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}", comment="Hasil AI mengerjakan soal tanpa melihat kunci")
    by_ai: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True, server_default=sa.true())
    edited: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False, server_default=sa.false())
    error: Mapped[str | None] = mapped_column(sa.Text)
    model: Mapped[str | None] = mapped_column(sa.String(64))

    __table_args__ = (sa.CheckConstraint("status IN ('queued', 'writing', 'ready', 'failed')", name="status_valid"),)
