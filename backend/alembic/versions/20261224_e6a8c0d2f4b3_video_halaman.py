"""Video halaman yang diganti akun official (docs/106)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "e6a8c0d2f4b3"
down_revision = "d5f7b9c1e3a2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "page_videos",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("slot", sa.String(40), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("mime_type", sa.String(64), nullable=False),
        sa.Column("size_bytes", sa.BigInteger(), nullable=False),
        sa.Column("width", sa.Integer(), nullable=False),
        sa.Column("height", sa.Integer(), nullable=False),
        sa.Column("duration", sa.Float(), nullable=False),
        sa.Column("storage_backend", sa.String(16), nullable=False),
        sa.Column("video_key", sa.String(512), nullable=False, unique=True),
        sa.Column("poster_key", sa.String(512), nullable=False),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_page_videos_slot", "page_videos", ["slot"])
    op.create_index("uq_page_videos_active_slot", "page_videos", ["slot"], unique=True, postgresql_where=sa.text("active"))


def downgrade() -> None:
    op.drop_table("page_videos")
