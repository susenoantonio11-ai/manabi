"""Berkas materi untuk papan video avatar (docs/75)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "f3b5d7e9a1c2"
down_revision = "e2a4c6d8f0b1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("board_material", JSONB(), comment="Berkas materi papan dan hasil pencocokannya (docs/75)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "board_material")
