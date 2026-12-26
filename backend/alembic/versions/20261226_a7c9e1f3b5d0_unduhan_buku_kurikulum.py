"""Berkas buku kurikulum yang bisa diunduh (docs/139)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "a7c9e1f3b5d0"
down_revision = "f6b8d0e2a4c9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "curriculum_files",
        sa.Column("kind", sa.String(16), primary_key=True),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("storage_backend", sa.String(16), nullable=False),
        sa.Column("key", sa.String(512), nullable=False),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("curriculum_files")
