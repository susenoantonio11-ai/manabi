"""Poin papan untuk semua video avatar (docs/79)."""
import sqlalchemy as sa

from alembic import op

revision = "b5d7f9a1c3e4"
down_revision = "a4c6e8f0b2d3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("points", sa.String(8), comment="Pemilihan poin papan: kosong, wait, done, off, admin (docs/79)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "points")
