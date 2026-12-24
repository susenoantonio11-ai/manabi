"""Subtitle multibahasa video pembahasan (docs/102)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "a7c9e1b3d5f8"
down_revision = "f1b3d5e7a9c2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "explainer_subtitles",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("video_id", UUID(as_uuid=True), sa.ForeignKey("explainer_videos.id", ondelete="CASCADE")),
        sa.Column("script_id", UUID(as_uuid=True), sa.ForeignKey("lesson_explainers.id", ondelete="CASCADE")),
        sa.Column("lang", sa.String(8), nullable=False),
        sa.Column("version", sa.String(40), nullable=False, comment="Versi perintah AI, berubah = diterjemahkan ulang"),
        sa.Column("lines", JSONB, nullable=False, server_default="{}", comment="{kalimat asli: terjemahan}"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("(video_id IS NULL) <> (script_id IS NULL)", name="one_owner"),
        sa.UniqueConstraint("video_id", "lang"),
        sa.UniqueConstraint("script_id", "lang"),
    )


def downgrade() -> None:
    op.drop_table("explainer_subtitles")
