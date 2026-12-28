"""Alat ruang Smart Classroom (docs/121): terjemahan Kamus dan catatan pelajaran siswa."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class DictionaryGloss(TimestampMixin, Base):
    """Arti satu kata Kamus dalam satu bahasa, diterjemahkan AI dari arti Inggris JMdict. Dibuat sekali untuk semua siswa."""
    __tablename__ = "dictionary_glosses"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    word: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    reading: Mapped[str] = mapped_column(sa.String(128), nullable=False)
    lang: Mapped[str] = mapped_column(sa.String(8), nullable=False)
    meaning: Mapped[str] = mapped_column(sa.Text, nullable=False)
    example: Mapped[str | None] = mapped_column(sa.Text, comment="Terjemahan contoh kalimatnya, kosong bila tidak ada contoh")
    checked_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), comment="Diperiksa akun official, kosong = masih tulisan AI")
    llm_model: Mapped[str | None] = mapped_column(sa.String(64))

    __table_args__ = (sa.UniqueConstraint("word", "reading", "lang", name="uq_dictionary_glosses_word_reading_lang"),)


class ClassNote(TimestampMixin, Base):
    """Satu halaman buku catatan: isi papan satu pelajaran, kalimat buatan siswa, dan jawaban yang masih salah."""
    __tablename__ = "class_notes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    course: Mapped[str] = mapped_column(sa.String(40), nullable=False, comment="Kelas asalnya, mis. grammar atau kanji")
    lesson_key: Mapped[str] = mapped_column(sa.String(200), nullable=False)
    title: Mapped[str] = mapped_column(sa.String(200), nullable=False)
    href: Mapped[str] = mapped_column(sa.String(500), nullable=False)
    page: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}")
    finished_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))
    saved: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Isi saat siswa terakhir menekan Simpan, tampil di My Learning")
    saved_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))

    @property
    def changed(self) -> bool:
        """Ada tulisan yang belum disimpan siswa. Langkah papan yang dibuka bukan tulisan."""
        page, saved = ({k: v for k, v in (x or {}).items() if k != "steps" and v} for x in (self.page, self.saved))
        return page != saved

    __table_args__ = (
        sa.UniqueConstraint("user_id", "lesson_key", name="uq_class_notes_user_lesson"),
        sa.Index("ix_class_notes_user_course", "user_id", "course", "updated_at"),
    )
