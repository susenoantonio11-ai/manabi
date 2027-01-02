"""Paket Persiapan bernomor tetap per jenis soal, mis. BP.000001 (docs/250). Isinya menunjuk soal yang sudah ada, tidak menyalinnya."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class PrepPack(TimestampMixin, Base):
    __tablename__ = "prep_packs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    exam: Mapped[str] = mapped_column(sa.String(8), nullable=False, comment="jlpt atau jft")
    level: Mapped[int] = mapped_column(sa.SmallInteger, nullable=False, comment="1 sampai 5, JFT = 0")
    code: Mapped[str] = mapped_column(sa.String(2), nullable=False, comment="Kode tetap jenis materi: KJ, KK, BP, DK, CK")
    number: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    source_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), comment="Paket simulasi asalnya, kosong = soal yang bukan dari simulasi")

    __table_args__ = (sa.UniqueConstraint("exam", "level", "code", "number"),)


class PrepPackQuestion(Base):
    __tablename__ = "prep_pack_questions"

    question_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True)
    pack_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("prep_packs.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(sa.Integer, nullable=False)


class ExamPackPart(Base):
    """Satu kelas dari paket simulasi yang masih ditinjau, diterbitkan akun official ke Persiapan saja (docs/251)."""
    __tablename__ = "exam_pack_parts"

    record_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("question_bank_records.id", ondelete="CASCADE"), primary_key=True)
    category: Mapped[str] = mapped_column(sa.String(16), primary_key=True, comment="Kelas soal yang terbit: kanji, vocabulary, grammar, reading, listening")
    published_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    published_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)
