"""Paket Materi: folder berisi 50 kanji atau kosakata yang disimpan siswa dari materi atau ditandai favorit (docs/168)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision = "f8c0e2a4b6d1"
down_revision = "e6a8c0d2f4b7"
branch_labels = None
depends_on = None

SIZE = 50


def upgrade() -> None:
    op.create_table(
        "material_packs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.Enum("vocabulary", "kanji", name="study_card_kind", native_enum=False, create_constraint=True, length=32),
                  nullable=False),
        sa.Column("level", sa.SmallInteger, nullable=False, comment="5 sampai 1, 0 = di luar daftar level"),
        sa.Column("number", sa.Integer, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("level BETWEEN 0 AND 5", name=op.f("ck_material_packs_level_range")),
        sa.UniqueConstraint("user_id", "kind", "level", "number", name="uq_material_packs_user_kind_level_number"),
    )
    op.add_column("study_cards", sa.Column("pack_id", UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(op.f("fk_study_cards_pack_id_material_packs"), "study_cards", "material_packs", ["pack_id"], ["id"], ondelete="SET NULL")
    op.create_index(op.f("ix_study_cards_pack_id"), "study_cards", ["pack_id"])

    # Simpan cepat dulu menulis "tersimpan di Favorit" tanpa menyalakan tandanya. Kartunya dikenali dari arti Indonesia yang kosong.
    op.execute("""UPDATE study_cards c SET bookmarked = true WHERE NOT c.bookmarked AND c.meaning_id = ''
                  AND EXISTS (SELECT 1 FROM collection_contexts x WHERE x.card_id = c.id)""")
    # Yang sudah tersimpan dari materi atau bertanda favorit dibagi per 50 menurut waktu disimpan. Satu kanji cukup satu kartu.
    op.execute(f"""
        CREATE TEMP TABLE filing ON COMMIT DROP AS
        WITH kept AS (
            SELECT c.id, c.user_id, c.kind, c.created_at,
                   CASE WHEN c.kind = 'kanji'
                        THEN (SELECT max(k.jlpt_level) FROM kanji k WHERE k.character = trim(c.term) AND k.origin = 'source')
                        ELSE COALESCE(c.jlpt_level, (SELECT max(v.jlpt_level) FROM vocabulary v WHERE v.id = c.vocabulary_id
                                     OR (c.vocabulary_id IS NULL AND v.origin = 'source' AND v.lemma = c.term
                                         AND v.reading IN (c.reading, c.reading || 'する')))) END AS level,
                   CASE WHEN c.kind = 'kanji' THEN row_number() OVER (PARTITION BY c.user_id, c.kind, trim(c.term)
                                                                      ORDER BY c.kanji_id IS NULL, c.created_at, c.id) ELSE 1 END AS copy
            FROM study_cards c
            WHERE c.bookmarked OR EXISTS (SELECT 1 FROM collection_contexts x WHERE x.card_id = c.id)
        )
        SELECT id, user_id, kind, COALESCE(level, 0) AS level,
               (row_number() OVER (PARTITION BY user_id, kind, COALESCE(level, 0) ORDER BY created_at, id) - 1) / {SIZE} + 1 AS number
        FROM kept WHERE copy = 1""")
    op.execute("""INSERT INTO material_packs (id, user_id, kind, level, number)
                  SELECT gen_random_uuid(), user_id, kind, level, number FROM (SELECT DISTINCT user_id, kind, level, number FROM filing) f""")
    op.execute("""UPDATE study_cards c SET pack_id = p.id FROM filing f JOIN material_packs p USING (user_id, kind, level, number)
                  WHERE c.id = f.id""")


def downgrade() -> None:
    op.drop_index(op.f("ix_study_cards_pack_id"), "study_cards")
    op.drop_constraint(op.f("fk_study_cards_pack_id_material_packs"), "study_cards", type_="foreignkey")
    op.drop_column("study_cards", "pack_id")
    op.drop_table("material_packs")
