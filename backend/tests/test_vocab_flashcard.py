"""Vocabulary Flashcard (docs/171): paket 50 kata, isi putaran, jadwal ulang yang sama, Paket Materi, dan ucapan."""
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException
from sqlalchemy import select

from app.models import LearningProgress, StudyCard, User
from app.services import furigana, vocab_service
from app.services.word_speech import spoken
from tests.conftest import register
from tests.test_vocab import vocab  # noqa: F401

API = "/api/v1/vocab"
QUICK = "/api/v1/collect/quick"


def _packs(client, level=1, **params):
    r = client.get(f"{API}/flashcard/packs", params={"level": level, **params})
    assert r.status_code == 200, r.text
    return r.json()


def _study(client, level=1, **params):
    r = client.get(f"{API}/flashcard/study", params={"level": level, "limit": 50, **params})
    assert r.status_code == 200, r.text
    return r.json()


def _grade(client, w, grade):
    r = client.post(f"{API}/study/grade", json={"vocabulary_id": w["key"], "grade": grade})
    assert r.status_code == 200, r.text


def test_due_from_every_level(client, db, vocab):  # noqa: F811
    """Pengingat "waktunya diulang" menghitung semua level, jadi putarannya juga dari semua level (docs/186)."""
    register(client)
    w = _study(client, pack="KT-N1-02", source="new")[0]
    _grade(client, w, "good")
    own = client.post("/api/v1/cards", json={"kind": "vocabulary", "term": "ほげ語", "reading": "ほげご", "meaning_id": "kata sendiri"}).json()
    client.post(f"/api/v1/cards/{own['id']}/review", json={"grade": "good"})
    # Kanji yang tidak ada di Kanji Library tidak punya kartu, jadi tidak boleh ikut dihitung
    lost = client.post("/api/v1/cards", json={"kind": "kanji", "term": "〇", "meaning_id": "nol"}).json()
    client.post(f"/api/v1/cards/{lost['id']}/review", json={"grade": "good"})
    assert _study(client, level=5, pack="due") == [] and client.get("/api/v1/cards/stats").json()["due_now"] == 0
    early = datetime.now(UTC) - timedelta(days=2)
    for lp in db.scalars(select(LearningProgress)):
        lp.due_at = early if str(lp.item_id) == own["id"] else early + timedelta(days=1)
    db.commit()
    due = _study(client, level=5, pack="due")
    assert [d["term"] for d in due] == ["ほげ語", w["term"]]
    stats = client.get("/api/v1/cards/stats").json()
    assert (stats["due_vocabulary"], stats["due_kanji"], stats["due_now"]) == (2, 0, 2)
    # Kartu di luar daftar level dinilai lewat card_id, lalu keluar dari hitungan
    assert client.post(f"{API}/study/grade", json={"card_id": due[0]["card_id"], "grade": "good"}).status_code == 200
    assert [d["term"] for d in _study(client, level=5, pack="due")] == [w["term"]]


def test_packs_and_schedule(client, vocab):  # noqa: F811
    register(client)
    packs = _packs(client)
    assert [(p["name"], len(p["items"])) for p in packs] == [(f"KT-N1-0{n}", 50) for n in range(1, 5)] + [("KT-N1-05", 30)]
    assert {i["status"] for p in packs for i in p["items"]} == {"not_started"}
    # Isi putaran sama urutannya dengan paketnya
    words = _study(client, pack="KT-N1-02", source="new")
    assert [w["key"] for w in words] == [i["key"] for i in packs[1]["items"]]
    a, b = words[:2]
    _grade(client, a, "good")
    _grade(client, b, "again")
    now = {i["key"]: i for i in _packs(client)[1]["items"]}
    assert (now[a["key"]]["status"], now[a["key"]]["remembered"]) == ("learning", True)
    assert (now[b["key"]]["status"], now[b["key"]]["remembered"]) == ("review", False)
    due = _study(client, pack="KT-N1-02", source="due")
    assert [w["key"] for w in due] == [b["key"]] and due[0]["state"] == "review"
    assert len(_study(client, pack="KT-N1-02", source="new")) == 48
    # Diingat lagi sekarang = enam hari, tertulis sebelum dijawab
    got = next(w for w in _study(client, pack="KT-N1-02") if w["key"] == a["key"])
    assert got["srs"]["next_days"] == 6
    # Kartu yang baru dilihat tidak dikirim lagi
    rest = _study(client, pack="KT-N1-02", exclude=",".join(w["key"][:8] for w in words[:40]))
    assert {w["key"] for w in rest} == {w["key"] for w in words[40:]}
    # Tanpa paket = seluruh level, yang perlu diulang dulu
    assert _study(client)[0]["key"] == b["key"]
    assert client.get(f"{API}/flashcard/study", params={"level": 1, "pack": "KT-N1-99"}).status_code == 404
    # Sering lupa = dua kali atau lebih
    assert client.get(f"{API}/forgotten").json() == []
    _grade(client, b, "again")
    assert [w["key"] for w in client.get(f"{API}/forgotten").json()] == [b["key"]]
    client.put(f"{API}/words/{b['key']}/state", json={"status": "mastered"})
    assert client.get(f"{API}/forgotten").json() == []


def test_material_pack(client, vocab):  # noqa: F811
    register(client)
    text = _study(client, level=3)[0]["term"]
    saved = client.post(QUICK, json={"text": text, "context": {"selected_text": text}}).json()
    outside = client.post(QUICK, json={"text": "推し活", "context": {"selected_text": "推し活"}}).json()
    assert (saved["pack"], outside["pack"]) == ("KT-N3-Materi.01", "KT-Luar-Materi.01")
    packs = _packs(client, 3)
    assert [p["name"] for p in packs] == ["KT-N3-Materi.01", "KT-N3-01", "KT-N3-02", "KT-N3-03"]
    # Kata yang sama di kedua paket memakai key yang sama, jadi jadwalnya satu
    key = packs[0]["items"][0]["key"]
    _grade(client, _study(client, level=3, pack="KT-N3-Materi.01")[0], "good")
    assert [i["remembered"] for p in _packs(client, 3) for i in p["items"] if i["key"] == key] == [True, True]
    assert [i["text"] for i in _packs(client, 3, material=True)[0]["items"]] == [text]
    # Kata yang tidak ada di database tetap bisa dimainkan lewat kartunya
    w = _study(client, level=0, pack="KT-Luar-Materi.01")[0]
    assert (w["term"], w["vocabulary_id"], w["key"]) == ("推し活", None, w["card_id"])
    assert client.post(f"{API}/study/grade", json={"card_id": w["card_id"], "grade": "good"}).status_code == 200
    assert _packs(client, 0)[0]["items"][0]["remembered"]


def test_own_cards_only(client, db, vocab):  # noqa: F811
    register(client)
    client.post(QUICK, json={"text": "推し活", "context": {"selected_text": "推し活"}})
    assert db.query(StudyCard).count() == 1
    other = User(email="lain@example.com", password_hash="x", display_name="Lain")
    db.add(other)
    db.flush()
    assert vocab_service.flash_packs(db, other, 0) == []
    with pytest.raises(HTTPException):
        vocab_service.flash_study(db, other, 0, "all", 10, pack="KT-Luar-Materi.01")


def test_example_marks_the_word():
    def marked(text, term):
        toks = furigana.marked(text, term)
        assert "".join(t["s"] for t in toks) == text
        return "".join(t["s"] for t in toks if t["m"])

    assert marked("その映画をもう一度見たいな。", "映画") == "映画"
    assert marked("昨日パンを食べました。", "食べる") == "食べ"
    assert marked("銀行へ行く。", "行く") == "行く"  # bukan 行 di 銀行
    assert marked("いつ来ますか。", "いつ") == "いつ"
    assert marked("今日は休みだ。", "映画") == ""


@pytest.mark.parametrize(("term", "reading", "say"), [
    ("映画", "えいが", "えいが"), ("母", "はは", "ハハ"), ("二十日", "はつか", "はつか"), ("使う", "つかう", "ツカウ"),
    ("十", "(〜を) とお", "とお"), ("結婚", "けっこん (する)", "けっこん"), ("～歳", "～さい", "さい"), ("いただく", "頂く", "いただく"), ("コーヒー", "", "コーヒー"),
])
def test_spoken(term, reading, say):
    assert spoken(term, reading) == say
