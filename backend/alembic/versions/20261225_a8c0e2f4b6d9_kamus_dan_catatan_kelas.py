"""Kamus 12 bahasa dan catatan pelajaran di Smart Classroom (docs/121)."""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "a8c0e2f4b6d9"
down_revision = "f7b9d1e3a5c4"
branch_labels = None
depends_on = None


def _times() -> list[sa.Column]:
    return [sa.Column(x, sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False) for x in ("created_at", "updated_at")]


def upgrade() -> None:
    op.create_table(
        "dictionary_glosses",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("word", sa.String(64), nullable=False),
        sa.Column("reading", sa.String(128), nullable=False),
        sa.Column("lang", sa.String(8), nullable=False),
        sa.Column("meaning", sa.Text(), nullable=False),
        sa.Column("example", sa.Text(), nullable=True, comment="Terjemahan contoh kalimatnya, kosong bila tidak ada contoh"),
        sa.Column("llm_model", sa.String(64), nullable=True),
        *_times(),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_dictionary_glosses")),
        sa.UniqueConstraint("word", "reading", "lang", name="uq_dictionary_glosses_word_reading_lang"),
    )
    op.create_table(
        "class_notes",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("course", sa.String(40), nullable=False, comment="Kelas asalnya, mis. grammar atau kanji"),
        sa.Column("lesson_key", sa.String(200), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("href", sa.String(500), nullable=False),
        sa.Column("page", postgresql.JSONB(astext_type=sa.Text()), server_default="{}", nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        *_times(),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_class_notes_user_id_users"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_class_notes")),
        sa.UniqueConstraint("user_id", "lesson_key", name="uq_class_notes_user_lesson"),
    )
    op.create_index("ix_class_notes_user_course", "class_notes", ["user_id", "course", "updated_at"])


def downgrade() -> None:
    op.drop_table("class_notes")
    op.drop_table("dictionary_glosses")
