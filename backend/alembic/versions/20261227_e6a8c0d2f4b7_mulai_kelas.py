"""Kelas yang pernah dibuka siswa, untuk tombol Start learning dan Lanjutkan belajar (docs/166)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "e6a8c0d2f4b7"
down_revision = "c4e6a8d0b2f5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "class_starts",
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("course", sa.String(16), primary_key=True, comment="grammar"),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("class_starts")
