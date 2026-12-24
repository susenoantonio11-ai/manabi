"""Sulih suara video pembahasan dalam bahasa pilihan siswa (docs/103)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "c4e6a8b0d2f1"
down_revision = "a7c9e1b3d5f8"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_subtitles", sa.Column("dub", JSONB, comment="Sulih suara dari terjemahan ini: {hash, state, done, total, error, credits, at}"))


def downgrade() -> None:
    op.drop_column("explainer_subtitles", "dub")
