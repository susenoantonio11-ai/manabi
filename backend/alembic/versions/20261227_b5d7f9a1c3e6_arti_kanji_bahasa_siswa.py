"""Arti kanji dalam bahasa pilihan siswa, tidak hanya Inggris dan Indonesia (docs/169)."""
from alembic import op

revision = "b5d7f9a1c3e6"
down_revision = "f8c0e2a4b6d1"
branch_labels = None
depends_on = None

NAME = "ck_kanji_meanings_lang_valid"


def upgrade() -> None:
    op.execute(f"ALTER TABLE kanji_meanings DROP CONSTRAINT {NAME}")
    op.execute(f"ALTER TABLE kanji_meanings ADD CONSTRAINT {NAME} CHECK (lang IN ('en', 'id', 'ja', 'zh', 'ko', 'vi', 'th', 'tl', 'my', 'km', 'ne', 'es'))")


def downgrade() -> None:
    op.execute("DELETE FROM kanji_meanings WHERE lang NOT IN ('en', 'id')")
    op.execute(f"ALTER TABLE kanji_meanings DROP CONSTRAINT {NAME}")
    op.execute(f"ALTER TABLE kanji_meanings ADD CONSTRAINT {NAME} CHECK (lang IN ('en', 'id'))")
