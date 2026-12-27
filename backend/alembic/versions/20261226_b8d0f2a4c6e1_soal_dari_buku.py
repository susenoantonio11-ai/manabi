"""Kuis yang soalnya berasal dari buku kurikulum (docs/144)."""
import sqlalchemy as sa

from alembic import op

revision = "b8d0f2a4c6e1"
down_revision = "a7c9e1f3b5d0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("quiz_drafts", sa.Column("book_key", sa.String(40), comment="Soal dari buku kurikulum, misalnya bunpou-n4:3 (docs/144). Tidak dipakai di simulasi"))
    op.create_unique_constraint("uq_quiz_drafts_book_key", "quiz_drafts", ["book_key"])


def downgrade() -> None:
    op.drop_constraint("uq_quiz_drafts_book_key", "quiz_drafts")
    op.drop_column("quiz_drafts", "book_key")
