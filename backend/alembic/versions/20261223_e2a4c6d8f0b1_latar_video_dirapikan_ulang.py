"""Versi cara menghapus latar video avatar dan penanda perapian ulang (docs/73)."""
import sqlalchemy as sa

from alembic import op

revision = "e2a4c6d8f0b1"
down_revision = "d1f3b5c7e9a0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("look", sa.Integer(), nullable=False, server_default="0", comment="Versi cara menghapus latar (docs/73)"))
    op.add_column("explainer_videos", sa.Column("redo", sa.Integer(), nullable=False, server_default="0", comment="Berapa kali latar dirapikan ulang otomatis"))
    op.add_column("explainer_videos", sa.Column("redo_at", sa.DateTime(timezone=True), comment="Sedang dirapikan ulang, status tidak berubah"))


def downgrade() -> None:
    for name in ("redo_at", "redo", "look"):
        op.drop_column("explainer_videos", name)
