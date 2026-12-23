"""Materi yang ditulis guru untuk video Sensei: bacaan, teks dengar, kosakata, huruf dasar, percakapan (docs/81)."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "c6e8a0b2d4f5"
down_revision = "b5d7f9a1c3e4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "lesson_topics",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False, comment="vocabulary | reading | listening | kana | conversation"),
        sa.Column("program", sa.String(16), nullable=False, comment="jlpt | jft | foundation"),
        sa.Column("jlpt_level", sa.SmallInteger(), comment="Kosong untuk huruf dasar"),
        sa.Column("category", sa.String(24), comment="Jenis bacaan, jenis soal dengar, atau situasi percakapan"),
        sa.Column("title", sa.String(120), nullable=False),
        *(sa.Column(c, sa.Text(), nullable=False, server_default="") for c in ("meaning_id", "meaning_en", "text_ja", "translation_id", "translation_en")),
        sa.Column("items", postgresql.JSONB(), nullable=False, server_default="[]", comment="[{ja, id, en}] kata atau kalimat penting"),
        sa.Column("ai_fields", postgresql.JSONB(), nullable=False, server_default="[]", comment="Kolom yang diisi AI dan belum diubah guru"),
        sa.Column("created_by", postgresql.UUID(as_uuid=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("kind IN ('vocabulary', 'reading', 'listening', 'kana', 'conversation')", name=op.f("ck_lesson_topics_kind_valid")),
        sa.CheckConstraint("program IN ('jlpt', 'jft', 'foundation')", name=op.f("ck_lesson_topics_program_valid")),
        sa.CheckConstraint("jlpt_level IS NULL OR jlpt_level BETWEEN 1 AND 5", name=op.f("ck_lesson_topics_level_valid")),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], name=op.f("fk_lesson_topics_created_by_users"), ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_lesson_topics")),
    )
    op.create_index("ix_lesson_topics_place", "lesson_topics", ["program", "kind", "jlpt_level"])


def downgrade() -> None:
    op.drop_table("lesson_topics")
