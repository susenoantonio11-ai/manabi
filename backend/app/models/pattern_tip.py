"""コツ setiap pola kalimat (docs/152). Siswa hanya melihat isi `live`, yaitu yang sudah disetujui akun official."""
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class PatternTip(TimestampMixin, Base):
    __tablename__ = "pattern_tips"

    target_key: Mapped[str] = mapped_column(sa.String(160), primary_key=True, comment="Sama dengan lesson_explainers.target_key")
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False, comment="done = isi terakhir sudah tampil ke siswa")
    content: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}", comment="Draf {id, en, ja}")
    live: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Isi {id, en, ja} yang dilihat siswa, kosong = belum disetujui")
    material: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Isi pelajaran yang kurikulumnya ada di kode frontend (JFT)")
    fingerprint: Mapped[str] = mapped_column(sa.String(64), nullable=False, default="", server_default="", comment="Materi pola saat コツ ditulis")
    review: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict, server_default="{}", comment="Hasil AI memeriksa ulang: state, problem")
    by_ai: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True, server_default=sa.true())
    edited: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False, server_default=sa.false())
    error: Mapped[str | None] = mapped_column(sa.Text)
    model: Mapped[str | None] = mapped_column(sa.String(64))
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))
    approved_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"))

    __table_args__ = (sa.CheckConstraint("status IN ('queued', 'writing', 'failed', 'ready', 'done')", name="status_valid"),)
