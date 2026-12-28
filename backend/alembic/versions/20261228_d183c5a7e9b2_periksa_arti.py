"""Arti buatan AI bisa diperiksa akun official (docs/183): waktu diperiksa, dan teks Jepang di terjemahan kalimat contoh."""
import sqlalchemy as sa

from alembic import op

revision = "d183c5a7e9b2"
down_revision = "b5d7f9a1c3e6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("dictionary_glosses", sa.Column("checked_at", sa.DateTime(timezone=True), comment="Diperiksa akun official, kosong = masih tulisan AI"))
    # Kuncinya sidik jari dari kalimatnya, jadi kalimat Jepangnya dicari kembali dari semua contoh kalimat yang ada
    op.execute(r"""
        WITH texts AS (SELECT sentence_ja AS ja FROM vocab_examples UNION SELECT text_ja FROM kanji_examples WHERE kind = 'sentence'),
             langs AS (SELECT DISTINCT lang FROM ai_text_results WHERE kind = 'example_sentence'),
             keys AS (SELECT ja, encode(sha256(convert_to('example_sentence' || chr(31) || lang || chr(31) || ja, 'UTF8')), 'hex') AS key FROM texts, langs)
        UPDATE ai_text_results r SET content = r.content || jsonb_build_object('ja', keys.ja) FROM keys WHERE r.key = keys.key""")


def downgrade() -> None:
    op.execute("UPDATE ai_text_results SET content = content - 'ja' - 'checked' WHERE kind = 'example_sentence'")
    op.drop_column("dictionary_glosses", "checked_at")
