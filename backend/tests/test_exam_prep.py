"""Halaman Persiapan per kategori (docs/129): lembar per 問題, analisis dari jawaban nyata, pembahasan, dan susunan sesi."""
import uuid

import pytest
from sqlalchemy import update

from app.models import Question, QuestionExplanation
from app.models.enums import Category, ContentOrigin, ExplanationKind
from app.services import exam_prep as prep
from tests.conftest import register
from tests.test_practice import P, _make, _opt


@pytest.fixture
def pool(monkeypatch):
    """Soal uji dianggap sudah tayang di N3."""
    ids: list[str] = []
    monkeypatch.setattr(prep, "_pool", lambda db, user, exam, level: ([uuid.UUID(i) for i in ids], {uuid.UUID(i): 3 for i in ids}))
    return ids


def _type(db, ids, kind):
    db.execute(update(Question).where(Question.id.in_([uuid.UUID(i) for i in ids])).values(question_type=kind))
    db.commit()


def _start(client, **body):
    r = client.post(f"{P}/prep/session", json={"exam": "jlpt", "level": 3, **body})
    assert r.status_code == 201, r.text
    return client.get(f"{P}/sessions/{r.json()['session_id']}").json()


def _answer(client, s, item, pos, **kw):
    r = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": item["question_id"], "option_id": _opt(item, pos), **kw})
    assert r.status_code == 200, r.text
    return r.json()


def _row(client, mondai):
    rows = client.get(f"{P}/prep?exam=jlpt&level=3").json()["rows"]
    r = next(r for r in rows if r["mondai"] == mondai)
    return r["alone"], r["helped"], r["again"], r["fresh"]


def test_mondai_names():
    m = prep.mondai_of
    G, R, L, K, V = Category.GRAMMAR, Category.READING, Category.LISTENING, Category.KANJI, Category.VOCABULARY
    assert m("jlpt", 1, G, "sentence_order") == "文の文法２"
    assert m("jlpt", 3, L, "choukai_mondai_4") == "発話表現" and m("jlpt", 1, L, "choukai_mondai_4") == "即時応答"
    assert m("jlpt", 3, L, "listening_utterance") == "発話表現"
    assert m("jlpt", 1, L, "choukai_mondai_9") == "その他"
    assert m("jlpt", 1, K, None, "の言葉の読み方として最もよいもの") == "漢字読み"
    assert m("jlpt", 1, V, None, "意味が最も近いもの") == "言い換え類義"
    assert m("jlpt", 1, G, "kanji_reading", "soal tanpa petunjuk") == "その他"  # jenis yang salah kategori tidak dipakai
    assert m("jlpt", 5, R, "comprehension", chars=5000) == "内容理解・中文" and m("jlpt", 2, R, None, chars=5000) == "主張理解"
    assert m("jlpt", 1, R, "comprehension") == "その他"
    assert m("jft", 5, K, "kanji_reading") == "漢字の読み" and m("jft", 5, G, None) == "表現"


def test_traps():
    t = prep.trap
    assert [t("つうきん", "つきん"), t("さんびゃく", "さんひゃく"), t("きって", "きて"), t("待って", "待て"), t("待つ", "持つ"), t("えんかつ", "けいかく")] == [
        "long", "voiced", "small", "okurigana", "similar", "reading"]
    assert [prep.word_kind(w) for w in ("レストラン", "混雑", "忘れる", "ゆっくり")] == ["katakana", "kanji", "mixed", "hiragana"]


def test_sheet_follows_the_last_answer(client, db, pool):
    register(client)
    a = _make(client, 3)
    b = _make(client, 2)
    _type(db, a, "fill_blank")
    _type(db, b, "sentence_order")
    pool += a + b
    assert _row(client, "文の文法１") == (0, 0, 0, 3)
    s = _start(client, take=[{"category": "grammar", "mondai": "文の文法２", "count": 2}, {"category": "grammar", "mondai": "文の文法１", "count": 3}])
    names = s["config"]["prep"]["mondai"]
    assert [names[i["question_id"]] for i in s["items"]] == ["文の文法２"] * 2 + ["文の文法１"] * 3
    one, two, three = s["items"][2:]
    client.post(f"{P}/sessions/{s['id']}/study/help", json={"question_id": two["question_id"]})
    for item, pos in ((one, 1), (two, 1), (three, 3)):
        _answer(client, s, item, pos)
    assert _row(client, "文の文法１") == (1, 1, 1, 0)

    out = client.get(f"{P}/prep?exam=jlpt&level=3").json()
    (pick,) = out["analysis"]["grammar"]["picks"]
    assert pick["wrong"] == 1 and pick["ids"][0] == three["question_id"] and pick["other"] and pick["note"] is None
    assert "reading" not in out["analysis"]

    # hanya yang perlu diulang, lalu dijawab benar tanpa bantuan
    s2 = _start(client, scope="again", take=[{"category": "grammar", "mondai": "文の文法１", "count": 10}])
    assert [i["question_id"] for i in s2["items"]] == [three["question_id"]] and s2["items"][0]["answer"] is None
    _answer(client, s2, s2["items"][0], 1)
    assert _row(client, "文の文法１") == (2, 1, 0, 0)
    r = client.post(f"{P}/prep/session", json={"exam": "jlpt", "level": 3, "scope": "again", "take": [{"category": "grammar", "mondai": "文の文法１", "count": 5}]})
    assert r.status_code == 422


def test_running_exam_does_not_leak(client, db, pool):
    register(client)
    pool += _make(client, 1)
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 1}).json()
    _answer(client, s, s["items"][0], 2)
    url = f"{P}/prep/misses?exam=jlpt&level=3"
    assert client.get(url).json()["total"] == 0
    client.post(f"{P}/sessions/{s['id']}/submit")
    assert client.get(url).json()["total"] == 1


def test_misses_carry_answer_and_reason(client, db, pool):
    register(client)
    ids = _make(client, 2, "vocabulary")
    pool += ids
    db.add(QuestionExplanation(question_id=uuid.UUID(ids[0]), kind=ExplanationKind.DISTRACTORS, language="id", origin=ContentOrigin.AI_GENERATED,
                               content={"options": [{"position": 2, "note_id": "Artinya berbeda."}]}))
    db.commit()
    s = _start(client, question_ids=[ids[0]])
    _answer(client, s, s["items"][0], 2)
    out = client.get(f"{P}/prep/misses?exam=jlpt&level=3&category=vocabulary").json()
    (item,) = out["items"]
    assert item["why_mine"] == "Artinya berbeda." and item["answer"]["correct_option_id"] and out["mondai"][ids[0]]
    assert client.get(f"{P}/prep/misses?exam=jlpt&level=3&category=kanji").json()["total"] == 0
    assert client.get(f"{P}/prep?exam=jlpt&level=3").json()["analysis"]["vocabulary"]["picks"][0]["note"] == "Artinya berbeda."


def test_listening_counts_and_reading_time(client, db, pool):
    register(client)
    read = _make(client, 1, "reading", passage_ja="毎朝、駅まで歩きます。" * 10)
    _type(db, read, "comprehension")
    listen = _make(client, 3, "listening")
    _type(db, listen, "choukai_mondai_1")
    pool += read + listen
    s = _start(client, question_ids=read + listen)
    r, a, b, c = s["items"]
    _answer(client, s, r, 1, time_spent_ms=90_000)
    _answer(client, s, a, 1, heard=1)
    client.post(f"{P}/sessions/{s['id']}/study/script", json={"question_id": b["question_id"]})
    _answer(client, s, b, 1, heard=2)
    _answer(client, s, c, 3, heard=2)
    out = client.get(f"{P}/prep?exam=jlpt&level=3").json()["analysis"]
    assert out["reading"]["times"] == [{"mondai": "内容理解・短文", "seconds": 90, "count": 1}]
    assert out["listening"]["heard"] == [{"mondai": "課題理解", "once": 1, "twice": 0, "script": 1, "wrong": 1}]


def test_other_learners_are_not_mixed(client, db, pool):
    register(client)
    pool += _make(client, 1)
    s = _start(client, question_ids=pool)
    _answer(client, s, s["items"][0], 2)
    register(client, email="lain@example.com")
    assert client.get(f"{P}/prep/misses?exam=jlpt&level=3").json()["total"] == 0


def test_answers_to_any_bank_question_are_counted(client, db):
    """Tombol Mulai mengambil soal dari seluruh bank di levelnya, jadi jawabannya wajib muncul di analisis (docs/230)."""
    from tests.test_exam_setup import _kinds
    from tests.test_exam_setup import _start as begin
    register(client)
    _kinds(client, db, 3, "Koleksi belum ditransfer", {"fill_blank": 5}, "grammar")
    s, _ = begin(client, kind="prep", level=3, category="grammar", count=5, reveal="each")
    _answer(client, s, s["items"][0], 3)
    assert _row(client, "文の文法１") == (0, 0, 1, 4)
    out = client.get(f"{P}/prep/misses?exam=jlpt&level=3&category=grammar&limit=3").json()
    assert [i["question_id"] for i in out["items"]] == [s["items"][0]["question_id"]]
