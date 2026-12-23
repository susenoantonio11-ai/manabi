"""AI assistant for smartboard (docs/89)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "f1b3d5e7a9c2"
down_revision = "d7f9b1c3e5a6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("explainer_videos", sa.Column("board_ai", JSONB(none_as_null=True), comment="Papan yang ditulis AI dari ucapan video (docs/89)"))


def downgrade() -> None:
    op.drop_column("explainer_videos", "board_ai")
