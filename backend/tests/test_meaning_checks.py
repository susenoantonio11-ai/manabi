"""Arti dari AI diperiksa akun official (docs/183)."""
import importlib.util
from pathlib import Path

from sqlalchemy import func, select, text

from app.models import AITextResult, AuditLog, DictionaryGloss, Kanji, KanjiMeaning, User, VocabExample, VocabSet, Vocabulary
from app.models.enums import ContentOrigin
from app.services import meanings
from tests.conftest import register, register_admin
from tests.test_meanings import BOTH, SENTENCE, ai, ask, content  # noqa: F401

R = "/api/v1/admin/meanings"
WORD = ("食べる", "たべる")


def _items(client, **params):
    r = client.get(f"{R}/items", params=params)
    assert r.status_code == 200, r.text
    return r.json()


def _check(client, lang, *items):
    r = client.post(f"{R}/check", json={"lang": lang, "items": [dict(zip(("kind", "ja", "reading", "was", "text"), x, strict=True)) for x in items]})
    assert r.status_code == 200, r.text
    return r.json()


def test_only_official_accounts(client):
    register(client)
    body = {"lang": "vi", "items": [{"kind": "kanji", "ja": "日", "was": "a", "text": "a"}]}
    assert {client.get(R).status_code, client.get(f"{R}/items").status_code, client.post(f"{R}/check", json=body).status_code} == {403}


def test_checked_meaning_loses_the_badge_everywhere(client, db, ai, content):  # noqa: F811
    register_admin(client)
    ask(client, "/make", **BOTH)
    o = client.get(R, params={"lang": "vi"}).json()
    assert o["langs"] == {"vi": 4, "id": 0}
    assert {(c["kind"], c["level"], c["open"], c["done"]) for c in o["cells"]} == {("kanji", 5, 2, 0), ("word", 5, 1, 0), ("sentence", 5, 1, 0)}
    got = _items(client, lang="vi", kind="word")
    assert got == {"total": 1, "items": [{"kind": "word", "ja": WORD[0], "reading": WORD[1], "level": 5, "text": "[MOCK] to eat", "english": "to eat"}]}
    assert _items(client, lang="vi", kind="sentence")["items"][0]["english"] == "I eat rice."
    out = _check(client, "vi", ("kanji", "日", "", "[MOCK] day, sun", "[MOCK] day, sun"), ("word", *WORD, "[MOCK] to eat", " ăn "), ("sentence", SENTENCE, "", "[MOCK] I eat rice.", "Tôi ăn cơm."))
    assert out == {"checked": 3, "changed": 0}
    assert ask(client, **BOTH) == {"kanji": {"日": ("[MOCK] day, sun", False), "月": ("[MOCK] month, moon", True)},
                                   "words": {"食べる|たべる": ("ăn", False)}, "sentences": {SENTENCE: ("Tôi ăn cơm.", False)}}
    # Kamus membaca hasil yang sama, dan AI tidak menulis yang sudah diperiksa
    word = next(w for w in client.get("/api/v1/study/dictionary", params={"q": WORD[0], "lang": "vi"}).json()["items"] if w["word"] == WORD[0])
    assert (word["meaning"], word["ai"], word["example"]["translation"]) == ("ăn", False, "Tôi ăn cơm.")
    assert ask(client, "/make", **BOTH)["words"] == {"食べる|たべる": ("ăn", False)}
    assert _items(client, lang="vi", kind="word")["total"] == 0 and _items(client, lang="vi", kind="word", show="done")["items"][0]["text"] == "ăn"
    log = db.scalar(select(AuditLog).where(AuditLog.action == "meanings.checked"))
    assert log.meta["items"][0] == {"kind": "kanji", "ja": "日"} and log.meta["items"][1]["was"] == "[MOCK] to eat"


def test_indonesian_is_written_to_the_library(client, db, ai, content):  # noqa: F811
    register_admin(client)
    v = db.scalar(select(Vocabulary))
    v.meaning_id, v.meaning_id_origin = "makan", ContentOrigin.AI_GENERATED
    x = db.scalar(select(VocabExample))
    x.translation_id, x.translation_id_origin = "Saya makan nasi.", ContentOrigin.AI_GENERATED
    mine = VocabSet(level=1, number=1, owner_id=db.scalar(select(User.id)))
    db.add(mine)
    db.flush()
    db.add(Vocabulary(lemma="私物", reading="しぶつ", romaji="shibutsu", meanings_en=["private"], meaning_id="barang pribadi", meaning_id_origin=ContentOrigin.AI_GENERATED,
                      part_of_speech="noun", pos=["noun"], jlpt_level=1, origin=ContentOrigin.USER, set_id=mine.id))
    db.add(DictionaryGloss(word=WORD[0], reading=WORD[1], lang="id", meaning="tidak terlihat siswa"))
    db.commit()
    ask(client, "/make", lang="id", kanji=["日", "月"])
    # "hari" sudah ditulis guru, kata milik siswa tidak ikut, dan arti yang tidak terlihat siswa tidak dihitung
    assert client.get(R).json()["langs"] == {"id": 3}
    assert [i["ja"] for i in _items(client, kind="kanji")["items"]] == ["月"] and _items(client, kind="word")["items"][0]["text"] == "makan"
    assert _check(client, "id", ("kanji", "月", "", "[MOCK] month, moon", "bulan"), ("word", *WORD, "makan", "makan"), ("sentence", SENTENCE, "", "Saya makan nasi.", "Aku makan nasi."))["checked"] == 3
    db.expire_all()
    k = db.scalar(select(Kanji).where(Kanji.character == "月"))
    assert (k.meaning_id, k.meaning_id_origin) == ("bulan", ContentOrigin.USER)
    assert db.execute(select(KanjiMeaning.meaning, KanjiMeaning.origin).where(KanjiMeaning.kanji_id == k.id, KanjiMeaning.lang == "id")).all() == [("bulan", ContentOrigin.USER)]
    assert db.scalar(select(Vocabulary.meaning_id_origin).where(Vocabulary.lemma == WORD[0])) == ContentOrigin.USER
    assert db.scalar(select(VocabExample.translation_id)) == "Aku makan nasi."
    assert client.get(R).json()["langs"] == {"id": 0}
    # Yang sudah diperiksa masih bisa dibetulkan lagi
    assert _check(client, "id", ("kanji", "月", "", "bulan", "bulan, bulan (waktu)"))["checked"] == 1


def test_changed_unknown_and_empty_are_refused(client, db, ai, content):  # noqa: F811
    register_admin(client)
    ask(client, "/make", **BOTH)
    assert _check(client, "vi", ("kanji", "日", "", "yang lama", "x"), ("word", "でたらめ", "でたらめ", "x", "x")) == {"checked": 0, "changed": 2}
    assert client.post(f"{R}/check", json={"lang": "vi", "items": [{"kind": "kanji", "ja": "日", "was": "[MOCK] day, sun", "text": "  "}]}).status_code == 422
    assert client.post(f"{R}/check", json={"lang": "en", "items": [{"kind": "kanji", "ja": "日", "was": "day", "text": "day"}]}).status_code == 422
    assert db.scalar(select(func.count()).select_from(DictionaryGloss)) == 1


def test_search_and_dictionary_examples(client, db, ai, content):  # noqa: F811
    register_admin(client)
    db.add(DictionaryGloss(word=WORD[0], reading=WORD[1], lang="ko", meaning="먹다", example="밥을 먹는다."))
    db.commit()
    ask(client, "/make", kanji=["日", "月", "火"])
    assert [i["ja"] for i in _items(client, lang="vi", kind="kanji", q="moon")["items"]] == ["月"] and _items(client, lang="vi", kind="kanji", q="100%")["total"] == 0
    assert _items(client, lang="vi", kind="kanji", level=4)["total"] == 0 and len(_items(client, lang="vi", kind="kanji", limit=2, offset=2)["items"]) == 1
    # Terjemahan contoh di Kamus ikut diperiksa sebagai kalimat
    assert _items(client, lang="ko", kind="sentence")["items"][0]["text"] == "밥을 먹는다."
    _check(client, "ko", ("sentence", SENTENCE, "", "밥을 먹는다.", "밥을 먹습니다."))
    assert _items(client, lang="ko", kind="sentence")["total"] == 0 and db.scalar(select(DictionaryGloss.example)) is None
    assert ask(client, lang="ko", sentences=[SENTENCE])["sentences"] == {SENTENCE: ("밥을 먹습니다.", False)}


def test_control_room_counts_them(client, db, ai, content):  # noqa: F811
    register_admin(client)
    ask(client, "/make", **BOTH)
    line = next(x for x in client.get("/api/v1/admin/control-room").json()["lines"] if x["key"] == "explanations")
    station = next(s for s in line["stations"] if s["key"] == "approve")
    assert (station["count"], station["waiting"]) == (4, True)
    assert [(i["kind"], i["count"], i["href"]) for i in station["items"]] == [("meaning", 4, "/course/add-material?section=all&meaning=1")]


def test_migration_finds_the_japanese_sentence_again(client, db, content):  # noqa: F811
    db.add(AITextResult(key=meanings.sentence_key(SENTENCE, "vi"), kind=meanings.SENTENCE, lang="vi", content={"text": "Tôi ăn cơm."}))
    db.commit()
    f = next((Path(__file__).parent.parent / "alembic/versions").glob("*_periksa_arti.py"))
    spec = importlib.util.spec_from_file_location("periksa_arti", f)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)

    class Op:
        add_column = staticmethod(lambda *a, **k: None)
        execute = staticmethod(lambda q: db.execute(text(q)))

    m.op = Op
    m.upgrade()
    db.commit()
    assert db.scalar(select(AITextResult.content)) == {"text": "Tôi ăn cơm.", "ja": SENTENCE}
