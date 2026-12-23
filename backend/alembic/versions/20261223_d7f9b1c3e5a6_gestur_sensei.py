"""Kode gestur dan ekspresi Sensei per video avatar (docs/83)."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "d7f9b1c3e5a6"
down_revision = "e8a0c2d4f6b7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("gestures", postgresql.JSONB(), comment="Kode gestur dan ekspresi per detik (docs/83)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "gestures")
