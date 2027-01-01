"""Pengaman login (docs/235): kode kedua akun official dan tautan atur ulang kata sandi."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserTotp(Base):
    """Kode kedua dari aplikasi authenticator. Berlaku sejak confirmed_at terisi."""
    __tablename__ = "user_totp"

    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    ciphertext: Mapped[str] = mapped_column(sa.Text, nullable=False, comment="Kunci TOTP, dienkripsi secret_box")
    confirmed_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))
    last_step: Mapped[int] = mapped_column(sa.BigInteger, default=0, server_default="0", nullable=False, comment="Langkah waktu terakhir yang dipakai, supaya satu kode hanya berlaku sekali")
    backup_hashes: Mapped[list] = mapped_column(JSONB, default=list, server_default="[]", nullable=False, comment="SHA-256 kode cadangan yang belum dipakai")
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)


class PasswordReset(Base):
    """Tautan atur ulang kata sandi. Yang disimpan hanya hash tokennya, dan barisnya dihapus setelah dipakai."""
    __tablename__ = "password_resets"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    target: Mapped[str] = mapped_column(sa.String(8), nullable=False, comment="account = kata sandi akun, student = kata sandi ID Siswa")
    token_hash: Mapped[str] = mapped_column(sa.String(64), nullable=False, unique=True)
    expires_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False)

    __table_args__ = (sa.CheckConstraint("target IN ('account','student')", name="password_reset_target_values"),)
