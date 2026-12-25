"""Betulkan arti 38 kata kana di database kosakata JLPT (docs/114).

Kata yang ditulis dengan kana saja sempat dipasangkan dengan kata lain yang bunyinya sama, misalnya いつ berarti "five"
dan はい berarti "lung". Arti, kelas kata, dan nomor JMdict diambil lagi dari app/data/jlpt_vocab.json yang sudah
dibetulkan. Arti Indonesia buatan AI dari arti yang salah dikosongkan supaya diterjemahkan ulang. Tulisan guru tidak diubah.
"""
import json
from pathlib import Path

import sqlalchemy as sa

from alembic import op

revision = "f7b9d1e3a5c4"
down_revision = "e6a8c0d2f4b3"
branch_labels = None
depends_on = None

WORDS = (
    "いつ ここ この はく ない そこ そう どう はい なる うち その よく あれ かける つける じゃ あなた かかる すり "
    "うん こう ぶどう くれる あ とうとう と ほぼ ちょうだい たとえ いつか より まく やかん しめる あざ そらす ホース"
).split()
DATA = Path(__file__).resolve().parents[2] / "app" / "data" / "jlpt_vocab.json"


def upgrade() -> None:
    entries = {e["t"]: e for e in json.loads(DATA.read_text(encoding="utf-8"))["entries"] if e["t"] == e["r"]}
    stmt = sa.text("""
        UPDATE vocabulary SET meanings_en = :g, pos = :p, part_of_speech = :first, jmdict_seq = :s,
            meaning_id = CASE WHEN meaning_id_origin::text ILIKE 'ai_generated' THEN NULL ELSE meaning_id END,
            meaning_id_origin = CASE WHEN meaning_id_origin::text ILIKE 'ai_generated' THEN NULL ELSE meaning_id_origin END
        WHERE lemma = :t AND reading = :t AND level_source = 'waller_list' AND jmdict_seq IS DISTINCT FROM :s
    """).bindparams(sa.bindparam("g", type_=sa.ARRAY(sa.Text())), sa.bindparam("p", type_=sa.ARRAY(sa.Text())))
    for word in WORDS:
        e = entries[word]
        op.get_bind().execute(stmt, {"t": word, "g": e["g"], "p": e["p"], "first": e["p"][0], "s": e["s"]})


def downgrade() -> None:
    """Arti yang salah tidak dikembalikan."""
