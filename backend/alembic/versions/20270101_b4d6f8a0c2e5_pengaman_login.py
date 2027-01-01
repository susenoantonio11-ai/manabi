"""Pengaman login (docs/235): kode kedua akun official dan tautan atur ulang kata sandi. Dua tabel baru, tabel lama tidak berubah."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "b4d6f8a0c2e5"
down_revision = "a3c5e7b9d1f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "user_totp",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("ciphertext", sa.Text(), nullable=False, comment="Kunci TOTP, dienkripsi secret_box"),
        sa.Column("confirmed_at", sa.DateTime(timezone=True)),
        sa.Column("last_step", sa.BigInteger(), server_default="0", nullable=False, comment="Langkah waktu terakhir yang dipakai, supaya satu kode hanya berlaku sekali"),
        sa.Column("backup_hashes", postgresql.JSONB(), server_default="[]", nullable=False, comment="SHA-256 kode cadangan yang belum dipakai"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "password_resets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("target", sa.String(8), nullable=False, comment="account = kata sandi akun, student = kata sandi ID Siswa"),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("target IN ('account','student')", name="password_reset_target_values"),
    )


def downgrade() -> None:
    op.drop_table("password_resets")
    op.drop_table("user_totp")
