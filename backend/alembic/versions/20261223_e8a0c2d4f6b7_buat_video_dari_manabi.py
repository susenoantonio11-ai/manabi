"""Pembuatan video Sensei dari MANABI lewat HeyGen (docs/82)."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "e8a0c2d4f6b7"
down_revision = "c6e8a0b2d4f5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("gen", postgresql.JSONB(none_as_null=True), comment="Pembuatan video dari MANABI lewat HeyGen (docs/82), kosong = diunggah"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "gen")
