"""Buku kurikulum di /about/kurikulum (docs/138)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "f6b8d0e2a4c9"
down_revision = "e5a7c9d1f3b8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "curriculum_books",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(64), nullable=False),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("edition", sa.String(32), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("storage_backend", sa.String(16), nullable=False),
        sa.Column("manifest", JSONB(), nullable=False),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("uq_curriculum_books_active_slug", "curriculum_books", ["slug"], unique=True, postgresql_where=sa.text("active"))


def downgrade() -> None:
    op.drop_table("curriculum_books")
