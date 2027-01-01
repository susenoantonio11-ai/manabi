"""Video avatar untuk papan Pembahasan (docs/65), mis. hasil HeyGen yang diunggah guru/official/admin.

Isi berkas ada di object storage, tabel ini hanya metadata, teks ucapan, dan urutan isi papan. Siswa hanya menerima
baris berstatus approved. Ucapan dan papan memakai satu teks: `script` ditulis admin per bagian (draft, ditempel ke
HeyGen), lalu `captions` = kalimat yang sama dengan waktunya di video. `heard` = yang didengar mesin, untuk pemeriksaan."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class ExplainerVideo(TimestampMixin, Base):
    __tablename__ = "explainer_videos"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_key: Mapped[str] = mapped_column(sa.String(160), nullable=False, index=True, comment="Sama dengan lesson_explainers.target_key")
    title: Mapped[str] = mapped_column(sa.String(200), nullable=False)
    lang: Mapped[str] = mapped_column(sa.String(2), nullable=False)
    status: Mapped[str] = mapped_column(sa.String(16), nullable=False, default="processing")
    source: Mapped[dict] = mapped_column(JSONB, nullable=False)
    source_hash: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    filename: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    mime_type: Mapped[str] = mapped_column(sa.String(64), nullable=False)
    storage_backend: Mapped[str] = mapped_column(sa.String(16), nullable=False)
    original_key: Mapped[str | None] = mapped_column(sa.String(512), unique=True, comment="Kosong selama masih draf naskah")
    video_key: Mapped[str | None] = mapped_column(sa.String(512), comment="Hasil proses yang diputar siswa")
    width: Mapped[int | None] = mapped_column(sa.Integer)
    height: Mapped[int | None] = mapped_column(sa.Integer)
    duration: Mapped[float | None] = mapped_column(sa.Float)
    keyed: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=False, server_default=sa.false(),
                                        comment="Latar sudah dihapus: separuh bawah gambar = topeng transparansi")
    framing: Mapped[str | None] = mapped_column(sa.String(8), comment="Badan yang terekam: full, bust, unknown, kosong = belum dibaca (docs/238)")
    captions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]", comment="[{start, end, text, tokens}]")
    scenes: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]",
                                         comment="Bagian papan [{start, kind, ref, focus_option, order, checked}]")
    script: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]",
                                         comment="Naskah per bagian [{kind, ref, focus_option, order, text}]")
    heard: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]", comment="Hasil dengar mesin [{start, end, text}]")
    parent_id: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("explainer_videos.id", ondelete="SET NULL"), comment="Video yang diperbaiki")
    fixes: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default="[]",
                                        comment="[{line, action, text, speak, start, end, exact}] terhadap video parent")
    run: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")
    attempts: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")
    progress: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0")
    seen_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), comment="Kabar terakhir dari worker")
    error: Mapped[str | None] = mapped_column(sa.Text)
    look: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0", comment="Versi cara menghapus latar (docs/73)")
    redo: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=0, server_default="0", comment="Berapa kali latar dirapikan ulang otomatis")
    redo_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), comment="Sedang dirapikan ulang, status tidak berubah")
    board_material: Mapped[dict | None] = mapped_column(JSONB, comment="Berkas materi papan dan hasil pencocokannya (docs/75)")
    points: Mapped[str | None] = mapped_column(sa.String(8), comment="Pemilihan poin papan: kosong, wait, done, off, admin (docs/79)")
    gestures: Mapped[dict | None] = mapped_column(JSONB, comment="Kode gestur dan ekspresi per detik (docs/83)")
    gen: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Pembuatan video dari MANABI lewat HeyGen (docs/82), kosong = diunggah")
    board_ai: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Papan yang ditulis AI dari ucapan video (docs/89)")
    spoken: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True), comment="Naskah asli yang dibacakan, sumber subtitle dan sulih suara (docs/104)")
    created_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(sa.ForeignKey("users.id", ondelete="SET NULL"))
    reviewed_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))

    __table_args__ = (
        sa.CheckConstraint("lang IN ('id', 'ja', 'en')", name="lang_valid"),
        sa.CheckConstraint("status IN ('draft', 'processing', 'review', 'approved', 'rejected', 'failed', 'archived')", name="status_valid"),
        # Hanya satu video yang tayang per materi dan bahasa
        sa.Index("uq_explainer_videos_live", "target_key", "lang", unique=True, postgresql_where=sa.text("status = 'approved'")),
    )
