"""Penjaga ujian (docs/225): catatan siswa keluar dari halaman ujian, terpisah dari config supaya tidak tertimpa detak waktu."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "a3c5e7b9d1f4"
down_revision = "e4f6a8c0b2d5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("exam_sessions", sa.Column("guard_log", postgresql.JSONB(none_as_null=True), comment="Keluar halaman, keluar layar penuh, dan salin yang diblokir selama ujian"))


def downgrade() -> None:
    op.drop_column("exam_sessions", "guard_log")
