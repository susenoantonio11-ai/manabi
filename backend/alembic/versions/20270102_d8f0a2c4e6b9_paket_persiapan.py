"""Paket Persiapan bernomor tetap per jenis soal (docs/250). Dua tabel baru, tabel lama tidak berubah."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "d8f0a2c4e6b9"
down_revision = "c6e8a0b2d4f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "prep_packs",
        sa.Column("id", UUID(as_uuid=True), nullable=False),
        sa.Column("exam", sa.String(8), nullable=False, comment="jlpt atau jft"),
        sa.Column("level", sa.SmallInteger, nullable=False, comment="1 sampai 5, JFT = 0"),
        sa.Column("code", sa.String(2), nullable=False, comment="Kode tetap jenis materi: KJ, KK, BP, DK, CK"),
        sa.Column("number", sa.Integer, nullable=False),
        sa.Column("source_id", UUID(as_uuid=True), comment="Paket simulasi asalnya, kosong = soal yang bukan dari simulasi"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_prep_packs")),
        sa.UniqueConstraint("exam", "level", "code", "number", name=op.f("uq_prep_packs_exam")),
    )
    op.create_table(
        "prep_pack_questions",
        sa.Column("question_id", UUID(as_uuid=True), nullable=False),
        sa.Column("pack_id", UUID(as_uuid=True), nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.ForeignKeyConstraint(["question_id"], ["questions.id"], name=op.f("fk_prep_pack_questions_question_id_questions"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["pack_id"], ["prep_packs.id"], name=op.f("fk_prep_pack_questions_pack_id_prep_packs"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("question_id", name=op.f("pk_prep_pack_questions")),
    )
    op.create_index(op.f("ix_prep_pack_questions_pack_id"), "prep_pack_questions", ["pack_id"])


def downgrade() -> None:
    op.drop_table("prep_pack_questions")
    op.drop_table("prep_packs")
