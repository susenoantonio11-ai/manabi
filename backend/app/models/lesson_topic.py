"""Materi yang ditulis guru di Add Material dan belum ada di sumber lain (docs/81): bacaan, teks dengar, tema kosakata, huruf
dasar, atau percakapan. Kuncinya topic:<id>, dipakai naskah AI dan video HeyGen seperti materi lain.

Isi boleh kosong bila materinya ada di video. Siswa baru melihatnya setelah naskah atau videonya disetujui admin."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class LessonTopic(TimestampMixin, Base):
    __tablename__ = "lesson_topics"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    kind: Mapped[str] = mapped_column(sa.String(16), nullable=False, comment="vocabulary | reading | listening | kana | conversation")
    program: Mapped[str] = mapped_column(sa.String(16), nullable=False, comment="jlpt | jft | foundation")
    jlpt_level: Mapped[int | None] = mapped_column(sa.SmallInteger, comment="Kosong untuk huruf dasar")
    category: Mapped[str | None] = mapped_column(sa.String(24), comment="Jenis bacaan, jenis soal dengar, atau situasi percakapan")
    title: Mapped[str] = mapped_column(sa.String(120), nullable=False)
    meaning_id: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="")
    meaning_en: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="")
    text_ja: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="")
    translation_id: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="")
    translation_en: Mapped[str] = mapped_column(sa.Text, nullable=False, default="", server_default="")
    items: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]", comment="[{ja, id, en}] kata atau kalimat penting")
    ai_fields: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]", comment="Kolom yang diisi AI dan belum diubah guru")
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))

    __table_args__ = (
        sa.CheckConstraint("kind IN ('vocabulary', 'reading', 'listening', 'kana', 'conversation')", name="kind_valid"),
        sa.CheckConstraint("program IN ('jlpt', 'jft', 'foundation')", name="program_valid"),
        sa.CheckConstraint("jlpt_level IS NULL OR jlpt_level BETWEEN 1 AND 5", name="level_valid"),
        sa.Index("ix_lesson_topics_place", "program", "kind", "jlpt_level"),
    )
