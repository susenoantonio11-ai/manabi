"""Paket Materi (docs/168): highlight dan favorit masuk folder KJ-N5-Materi.01 atau KT-N5-Materi.01, 50 kartu per folder."""
import importlib.util
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import select, text

from app.models import CollectionContext, StudyCard, User, Vocabulary
from app.models.enums import ContentOrigin, StudyCardKind
from app.services import material_packs
from tests.conftest import register
from tests.test_kanji_library_api import kanji  # noqa: F401

KANJI = "/api/v1/kanji-library"
VOCAB = "/api/v1/vocab"
QUICK = "/api/v1/collect/quick"


@pytest.fixture
def small(monkeypatch):
    monkeypatch.setattr(material_packs, "PACK_SIZE", 3)


def _save(client, term):
    return client.post(QUICK, json={"text": term, "context": {"selected_text": term, "sentence": f"{term}を見る。"}}).json()


def _material(client, level=5):
    got = client.get(f"{KANJI}/packs", params={"level": level, "material": True}).json()
    return {p["name"]: [k["character"] for k in p["kanji"]] for p in got}


def _of_level(kanji, level):  # noqa: F811
    return [ch for ch, e in kanji.items() if (e["level"] or 0) == level]


def test_highlight_fills_packs(client, kanji, small):  # noqa: F811
    register(client)
    chars = _of_level(kanji, 5)[:4]
    assert [_save(client, ch)["pack"] for ch in chars] == ["KJ-N5-Materi.01"] * 3 + ["KJ-N5-Materi.02"]
    assert _material(client) == {"KJ-N5-Materi.01": chars[:3], "KJ-N5-Materi.02": chars[3:]}
    again = _save(client, chars[0])
    assert (again["status"], again["pack"]) == ("exists", "KJ-N5-Materi.01")
    # Paket Materi di depan, daftar level tetap utuh
    names = [p["name"] for p in client.get(f"{KANJI}/packs", params={"level": 5}).json()]
    assert names == ["KJ-N5-Materi.01", "KJ-N5-Materi.02", "KJ-N5-01"]

    def study(**params):
        return [k["character"] for k in client.get(f"{KANJI}/study", params={"level": 5, "limit": 50, **params}).json()["items"]]

    assert study(pack="KJ-N5-Materi.02") == chars[3:]
    assert set(study(source="bookmark")) == set(chars)  # highlight juga muncul di pilihan Favorit
    # Jadwalnya satu: diingat di Paket Materi = diingat di daftar level
    client.post(f"{KANJI}/kanji/{chars[0]}/review", json={"grade": "good"})
    seen = [k["remembered"] for p in client.get(f"{KANJI}/packs", params={"level": 5}).json() for k in p["kanji"] if k["character"] == chars[0]]
    assert seen == [True, True]


def test_star_on_and_off(client, kanji, small):  # noqa: F811
    register(client)
    a, b, c, d = _of_level(kanji, 5)[:4]
    star = lambda ch, on: client.post(f"{KANJI}/kanji/{ch}/bookmark", json={"bookmarked": on})  # noqa: E731
    for ch in (a, b, c, d):
        star(ch, True)
    star(a, False)
    # Yang lain tidak bergeser, tempat kosongnya dipakai kanji berikutnya
    assert _material(client) == {"KJ-N5-Materi.01": [b, c], "KJ-N5-Materi.02": [d]}
    assert _save(client, a)["status"] == "saved"
    assert set(_material(client)["KJ-N5-Materi.01"]) == {a, b, c}
    # Kanji yang sudah pernah dijawab di flashcard tetap bisa disimpan dari materi
    other = _of_level(kanji, 0)[0]
    client.post(f"{KANJI}/kanji/{other}/review", json={"grade": "again"})
    assert _save(client, other)["pack"] == "KJ-Luar-Materi.01" and _material(client, 0) == {"KJ-Luar-Materi.01": [other]}


def test_packs_are_private(client, kanji):  # noqa: F811
    register(client)
    _save(client, _of_level(kanji, 5)[0])
    register(client, "lain@example.com")
    assert _material(client) == {}


def test_words(client, db, small):
    v = Vocabulary(lemma="食べる", reading="たべる", jlpt_level=5, meanings_en=["to eat"], origin=ContentOrigin.SOURCE)
    db.add(v)
    db.commit()
    register(client)
    assert _save(client, "食べる")["pack"] == "KT-N5-Materi.01"
    mine = client.get(f"{VOCAB}/my").json()["items"][0]
    assert mine["bookmarked"]
    [pack] = client.get(f"{VOCAB}/packs").json()
    assert (pack["name"], pack["total"], pack["remembered"]) == ("KT-N5-Materi.01", 1, 0)
    words = client.get(f"{VOCAB}/my", params={"pack_id": pack["id"]}).json()["items"]
    assert [w["term"] for w in words] == ["食べる"]
    # Level diubah siswa = pindah folder, tanda favorit dimatikan = keluar
    client.patch(f"{VOCAB}/my/{mine['card_id']}", json={"jlpt_level": 3})
    assert [p["name"] for p in client.get(f"{VOCAB}/packs").json()] == ["KT-N3-Materi.01"]
    client.patch(f"{VOCAB}/my/{mine['card_id']}", json={"bookmarked": False})
    assert client.get(f"{VOCAB}/packs").json() == []


def test_noun_verb_gets_its_level(client, db):
    db.add(Vocabulary(lemma="経験", reading="けいけんする", jlpt_level=4, meanings_en=["experience"], origin=ContentOrigin.SOURCE))
    db.commit()
    register(client)
    assert _save(client, "経験")["pack"] == "KT-N4-Materi.01"


def test_migration_files_what_was_saved(client, db, kanji):  # noqa: F811
    """Yang tersimpan sebelum Paket Materi ada ikut dibagi per 50, dan highlight lama mendapat tanda favoritnya."""
    register(client)
    user = db.scalar(select(User))

    def card(term, kind=StudyCardKind.VOCABULARY, seen=False, **x):
        c = StudyCard(user_id=user.id, kind=kind, term=term, reading="", meaning_id="", origin=ContentOrigin.SOURCE, **x)
        db.add(c)
        db.flush()
        if seen:
            db.add(CollectionContext(user_id=user.id, card_id=c.id, selected_text=term, source_module="reading"))
        return c.id

    db.add(Vocabulary(lemma="経験", reading="けいけんする", jlpt_level=4, meanings_en=["experience"], origin=ContentOrigin.SOURCE))
    exp = card("経験", seen=True)
    db.get(StudyCard, exp).reading = "けいけん"
    for n in range(51):
        card(f"語{n}", bookmarked=True, jlpt_level=2)
    [ch, other] = _of_level(kanji, 5)[:2]
    lit = card(ch, StudyCardKind.KANJI, seen=True)
    plain = card(other, StudyCardKind.KANJI)
    db.commit()
    path = next((Path(__file__).parents[1] / "alembic/versions").glob("*_paket_materi.py"))
    spec = importlib.util.spec_from_file_location("paket_materi", path)
    mig = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mig)
    with Operations.context(MigrationContext.configure(db.connection())):
        mig.downgrade()
        mig.upgrade()
    db.commit()
    db.expire_all()
    rows = db.execute(text("""SELECT p.kind, p.level, p.number, count(*) FROM material_packs p JOIN study_cards c ON c.pack_id = p.id
                              GROUP BY 1, 2, 3 ORDER BY 1, 2, 3""")).all()
    assert [tuple(r) for r in rows] == [("kanji", 5, 1, 1), ("vocabulary", 2, 1, 50), ("vocabulary", 2, 2, 1), ("vocabulary", 4, 1, 1)]
    assert db.get(StudyCard, lit).bookmarked and db.get(StudyCard, plain).pack_id is None
