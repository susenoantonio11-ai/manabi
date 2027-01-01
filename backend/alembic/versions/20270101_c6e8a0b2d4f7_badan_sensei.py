"""Sensei seluruh badan atau setengah badan di video pembahasan (docs/238). Satu kolom baru yang boleh kosong."""
import sqlalchemy as sa

from alembic import op

revision = "c6e8a0b2d4f7"
down_revision = "b4d6f8a0c2e5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("framing", sa.String(8), comment="Badan yang terekam: full, bust, unknown, kosong = belum dibaca (docs/238)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "framing")
