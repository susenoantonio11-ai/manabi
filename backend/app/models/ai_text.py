"""Hasil AI untuk satu teks dalam satu bahasa, dibuat sekali lalu dipakai semua siswa (docs/135)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class AITextResult(TimestampMixin, Base):
    __tablename__ = "ai_text_results"

    key: Mapped[str] = mapped_column(sa.String(64), primary_key=True, comment="Sidik jari jenis, versi perintah AI, bahasa, dan teksnya")
    kind: Mapped[str] = mapped_column(sa.String(32), nullable=False, comment="Tujuan AI, mis. reader_translate")
    lang: Mapped[str] = mapped_column(sa.String(8), nullable=False)
    content: Mapped[dict] = mapped_column(JSONB, nullable=False)
    llm_model: Mapped[str | None] = mapped_column(sa.String(64))
