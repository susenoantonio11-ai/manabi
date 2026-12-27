"""Papan pelajaran yang disusun akun official di Smart Classroom (docs/149)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "a2c4e6b8d1f3"
down_revision = "b8d0f2a4c6e1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lesson_boards",
        sa.Column("target_key", sa.String(160), primary_key=True, comment="Sama dengan lesson_explainers.target_key"),
        sa.Column("captions", JSONB(), nullable=False, comment="Tulisan dan gambar di papan, bentuknya sama dengan explainer_videos.captions"),
        sa.Column("updated_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("lesson_boards")
