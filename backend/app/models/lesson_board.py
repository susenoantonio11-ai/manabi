"""Papan pelajaran yang disusun akun official langsung di Smart Classroom (docs/149)."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class LessonBoard(TimestampMixin, Base):
    __tablename__ = "lesson_boards"

    target_key: Mapped[str] = mapped_column(sa.String(160), primary_key=True, comment="Sama dengan lesson_explainers.target_key")
    captions: Mapped[list] = mapped_column(JSONB, nullable=False, comment="Tulisan dan gambar di papan, bentuknya sama dengan explainer_videos.captions")
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))
