"""Naskah acuan ucapan video Sensei (docs/104)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "d5f7b9c1e3a2"
down_revision = "c4e6a8b0d2f1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("spoken", JSONB, comment="Naskah asli yang dibacakan, sumber subtitle dan sulih suara (docs/104)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "spoken")
