"""Draf penjelasan jawaban yang ditulis AI dan disetujui admin (docs/134)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "c1e3a5b7d9f4"
down_revision = "b9d1f3a5c7e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "explanation_drafts",
        sa.Column("question_id", UUID(as_uuid=True), sa.ForeignKey("questions.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False, server_default="", comment="Isi dan kunci soal saat draf ditulis"),
        sa.Column("content", JSONB(), nullable=False, server_default="{}", comment="explanation_id, option_notes, key_point, translation_id"),
        sa.Column("key_check", JSONB(), nullable=False, server_default="{}", comment="Hasil AI mengerjakan soal tanpa melihat kunci"),
        sa.Column("by_ai", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("edited", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("error", sa.Text()),
        sa.Column("model", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('queued', 'writing', 'ready', 'failed')", name="status_valid"),
    )


def downgrade() -> None:
    op.drop_table("explanation_drafts")
