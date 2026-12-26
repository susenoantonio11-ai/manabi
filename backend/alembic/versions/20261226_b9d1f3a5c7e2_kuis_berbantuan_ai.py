"""Kuis yang ditulis dengan bantuan AI di Tambah Materi (docs/131)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "b9d1f3a5c7e2"
down_revision = "a8c0e2f4b6d9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "quiz_drafts",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("exam", sa.String(8), nullable=False, comment="jlpt | jft"),
        sa.Column("jlpt_level", sa.SmallInteger(), nullable=False),
        sa.Column("category", sa.String(16), nullable=False),
        sa.Column("kinds", JSONB(), nullable=False, comment="Jenis soal yang diminta"),
        sa.Column("topic", sa.String(200), nullable=False, server_default=""),
        sa.Column("source_text", sa.Text(), nullable=False, server_default="", comment="Bahan yang ditempel guru atau isi materi"),
        sa.Column("source_material_id", UUID(as_uuid=True), sa.ForeignKey("learning_materials.id", ondelete="SET NULL")),
        sa.Column("difficulty", sa.SmallInteger(), nullable=False, server_default="3"),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("wanted", sa.SmallInteger(), nullable=False, server_default="0", comment="Jumlah soal yang dituju saat AI menulis"),
        sa.Column("voicing", sa.Boolean(), nullable=False, server_default=sa.false(), comment="Audio soal mendengar sedang dibuat"),
        sa.Column("error", sa.Text()),
        sa.Column("items", JSONB(), nullable=False, server_default="[]"),
        sa.Column("model", sa.String(64)),
        sa.Column("record_id", UUID(as_uuid=True), sa.ForeignKey("question_bank_records.id", ondelete="SET NULL")),
        sa.Column("published_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('writing', 'draft', 'failed', 'published', 'withdrawn')", name="status_valid"),
        sa.CheckConstraint("exam IN ('jlpt', 'jft')", name="exam_valid"),
        sa.CheckConstraint("jlpt_level BETWEEN 1 AND 5", name="level_valid"),
        sa.CheckConstraint("difficulty BETWEEN 1 AND 5", name="difficulty_valid"),
    )


def downgrade() -> None:
    op.drop_table("quiz_drafts")
