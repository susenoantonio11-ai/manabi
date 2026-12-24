"""Terjemahan subtitle video pembahasan Sensei (docs/102). Satu baris = satu video atau naskah dalam satu bahasa.

Ucapan aslinya tidak disalin ke sini. `lines` memakai kalimat asli sebagai kunci, jadi kalimat yang diubah admin otomatis
diterjemahkan lagi, sedangkan kalimat lain tidak memanggil AI dua kali."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class ExplainerSubtitle(TimestampMixin, Base):
    __tablename__ = "explainer_subtitles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    video_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("explainer_videos.id", ondelete="CASCADE"))
    script_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("lesson_explainers.id", ondelete="CASCADE"))
    lang: Mapped[str] = mapped_column(sa.String(8), nullable=False)
    version: Mapped[str] = mapped_column(sa.String(40), nullable=False, comment="Versi perintah AI, berubah = diterjemahkan ulang")
    lines: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}", comment="{kalimat asli: terjemahan}")
    dub: Mapped[dict | None] = mapped_column(JSONB, comment="Sulih suara dari terjemahan ini: {hash, state, done, total, error, credits, at}")

    __table_args__ = (
        sa.CheckConstraint("(video_id IS NULL) <> (script_id IS NULL)", name="one_owner"),
        sa.UniqueConstraint("video_id", "lang"),
        sa.UniqueConstraint("script_id", "lang"),
    )
