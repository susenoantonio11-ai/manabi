"""Bagian paket simulasi yang terbit ke Persiapan saja (docs/251). Satu tabel baru, tabel lama tidak berubah."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "e9a1b3c5d7f0"
down_revision = "d8f0a2c4e6b9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "exam_pack_parts",
        sa.Column("record_id", UUID(as_uuid=True), nullable=False),
        sa.Column("category", sa.String(16), nullable=False, comment="Kelas soal yang terbit: kanji, vocabulary, grammar, reading, listening"),
        sa.Column("published_by", UUID(as_uuid=True)),
        sa.Column("published_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["record_id"], ["question_bank_records.id"], name=op.f("fk_exam_pack_parts_record_id_question_bank_records"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["published_by"], ["users.id"], name=op.f("fk_exam_pack_parts_published_by_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("record_id", "category", name=op.f("pk_exam_pack_parts")),
    )


def downgrade() -> None:
    op.drop_table("exam_pack_parts")
