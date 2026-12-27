"""Arti kanji, kata, dan contoh kalimat dalam bahasa pilihan siswa (docs/169)."""
import pytest
from sqlalchemy import func, select

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import AITextResult, AuditLog, DictionaryGloss, Kanji, KanjiMeaning, VocabExample, Vocabulary
from app.models.enums import ContentOrigin
from tests.conftest import register

API = "/api/v1/study/meanings"
QUIZ = "/api/v1/kanji-library/quiz"
SENTENCE = "ご飯を食べる。"


@pytest.fixture
def ai(monkeypatch):
    def use(name):
        monkeypatch.setattr(get_settings(), "ai_provider", name)
        get_provider.cache_clear()

    use("mock")
    yield use
    get_provider.cache_clear()


@pytest.fixture
def content(db):
    for i, (c, en, own) in enumerate([("日", ["day", "sun"], "hari"), ("月", ["month", "moon"], None), ("火", ["fire"], None), ("水", ["water"], None), ("木", ["tree"], None)]):
        db.add(Kanji(character=c, meanings_en=en, meaning_id=own, meaning_id_origin=ContentOrigin.USER if own else None, onyomi=["ニチ"], kunyomi=[f"{c}る"], level_source="uji",
                     jlpt_level=5, position=i, origin=ContentOrigin.SOURCE))
    v = Vocabulary(lemma="食べる", reading="たべる", romaji="taberu", meanings_en=["to eat"], part_of_speech="verb", pos=["verb"], jlpt_level=5, origin=ContentOrigin.SOURCE)
    db.add(v)
    db.flush()
    db.add(VocabExample(vocabulary_id=v.id, position=1, sentence_ja=SENTENCE, translation_en="I eat rice.", source="tatoeba"))
    db.commit()


def ask(client, path="", lang="vi", **body):
    r = client.post(API + path, json={"lang": lang, **body})
    assert r.status_code == 200, r.text
    return {kind: {x["key"]: (x["text"], x["ai"]) for x in items} for kind, items in r.json().items()}


BOTH = {"kanji": ["日", "月"], "words": [["食べる", "たべる"]], "sentences": [SENTENCE]}


def test_made_once_and_shared(client, db, ai, content):
    register(client)
    assert ask(client, **BOTH) == {"kanji": {}, "words": {}, "sentences": {}}
    made = ask(client, "/make", **BOTH)
    assert made["kanji"] == {"日": ("[MOCK] day, sun", True), "月": ("[MOCK] month, moon", True)}
    assert made["words"] == {"食べる|たべる": ("[MOCK] to eat", True)} and made["sentences"] == {SENTENCE: ("[MOCK] I eat rice.", True)}
    ai("none")  # sudah tersimpan, jadi tidak perlu AI lagi
    assert ask(client, "/make", **BOTH) == ask(client, **BOTH) == made
    assert db.scalar(select(func.count()).select_from(DictionaryGloss).where(DictionaryGloss.lang == "vi")) == 1


def test_indonesian_keeps_what_exists(client, db, ai, content):
    register(client)
    got = ask(client, "/make", lang="id", kanji=["日", "月"])["kanji"]
    assert got == {"日": ("hari", False), "月": ("[MOCK] month, moon", True)}
    db.expire_all()
    assert db.scalar(select(Kanji.meaning_id).where(Kanji.character == "日")) == "hari"
    assert db.scalar(select(Kanji.meaning_id).where(Kanji.character == "月")) == "[MOCK] month, moon"
    assert db.scalar(select(func.count()).select_from(KanjiMeaning).where(KanjiMeaning.lang == "id")) == 1


def test_only_manabi_text_reaches_ai(client, db, ai, content):
    register(client)
    calls = select(func.count()).select_from(AuditLog).where(AuditLog.action == "ai.call")
    before = db.scalar(calls)
    got = ask(client, "/make", words=[["でたらめな文", "でたらめ"]], sentences=["これはMANABIにない文です。"], kanji=["x"])
    assert got == {"kanji": {}, "words": {}, "sentences": {}} and db.scalar(calls) == before
    assert ask(client, "/make", lang="ja", sentences=[SENTENCE])["sentences"] == {}
    assert ask(client, "/make", lang="en", kanji=["日"])["kanji"] == {"日": ("day, sun", False)}
    assert db.scalar(select(func.count()).select_from(AITextResult)) == 0


def test_guest_reads_but_never_makes(client, db, ai, content):
    register(client)
    ask(client, "/make", kanji=["日"])
    client.cookies.clear()
    assert ask(client, kanji=["日", "月"])["kanji"] == {"日": ("[MOCK] day, sun", True)}
    assert client.post(f"{API}/make", json={"lang": "vi", "kanji": ["月"]}).status_code == 401


def test_quiz_uses_one_language(client, db, ai, content):
    register(client)
    params = {"level": 5, "mode": "meaning", "n": 5, "seed": 1}
    for lang in ("id", "vi"):  # belum lengkap: seluruh kuis bahasa Inggris, tidak tercampur "hari"
        got = client.get(QUIZ, params={**params, "lang": lang}).json()
        assert got["lang"] == "en" and "hari" not in str(got) and len(got["questions"]) == 5
    ask(client, "/make", kanji=["日", "月", "火", "水", "木"])
    got = client.get(QUIZ, params={**params, "lang": "vi"}).json()
    assert got["lang"] == "vi" and all(o.startswith("[MOCK]") for q in got["questions"] for o in q["options"])
