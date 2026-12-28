"""Catatan kelas yang disimpan siswa ke My Learning (docs/184): isi terakhir yang disimpan dan waktunya."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e4f6a8c0b2d5"
down_revision = "d183c5a7e9b2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("class_notes", sa.Column("saved", postgresql.JSONB(none_as_null=True), comment="Isi saat siswa terakhir menekan Simpan, tampil di My Learning"))
    op.add_column("class_notes", sa.Column("saved_at", sa.DateTime(timezone=True)))
    # Pelajaran yang sudah ditutup dengan "Simpan dan selesai" memang sudah disimpan siswa
    op.execute("UPDATE class_notes SET saved = page, saved_at = finished_at WHERE finished_at IS NOT NULL")


def downgrade() -> None:
    op.drop_column("class_notes", "saved_at")
    op.drop_column("class_notes", "saved")
