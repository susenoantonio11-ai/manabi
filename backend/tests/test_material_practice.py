"""Latihan per materi di Smart Classroom (docs/128)."""
import uuid

import pytest
from sqlalchemy import select, update

from app.models import Enrollment, GrammarPattern, MediaFolder, Question, User
from app.models.enums import ContentOrigin, EnrollmentStatus, GrammarLevelSource, VerificationStatus
from app.services import exam_program
from app.services.pattern_match import Finder, compile_pattern
from tests.conftest import register as register_student
from tests.conftest import register_admin as register

API = "/api/v1/practice/material"
LIBRARY = ["～ばかりに", "～ばかりか", "～ばかり", "～ずに", "～たばかり", "～ばかりでなく", "～というものだ"]


def _hit(name: str, text: str) -> bool:
    return bool(Finder(compile_pattern([name]), [x for x in LIBRARY if x != name]).find(text))


@pytest.mark.parametrize("name,text,found", [
    ("～たばかり", "日本に来たばかりで、まだ何も分からない。", True), ("～たばかり", "薬を飲んだばかりだ。", True),
    ("～たばかり", "弟は遊んでばかりいて、勉強しない。", False), ("～たばかり", "雨が降ったばかりに、試合は中止になった。", False),
    ("～たばかり", "雨が降ったばかりか、風も強い。", False), ("～ばかり", "来たばかりです。", False), ("～ばかり", "肉ばかり食べる。", True),
    ("～をものともせずに", "彼は雨をものともせずに走った。", True), ("～にほかならない", "努力の結果にほかなりません。", True),
    ("～ば～ほど", "考えれば考えるほど分からない。", True), ("～てしまう", "全部食べてしまった。", True),
])
def test_pattern(name, text, found):
    assert _hit(name, text) is found


def _question(client, category, stem, options, right=0, **extra):
    r = client.post("/api/v1/questions", json={
        "category": category.lower(), "stem_ja": stem, "options": [{"position": i + 1, "text_ja": o} for i, o in enumerate(options)],
        "correct_position": right + 1, "explanation_id": "x", **extra})
    assert r.status_code == 201, r.text
    client.post(f"/api/v1/questions/{r.json()['id']}/verify", json={"status": "VERIFIED"})
    return r.json()["id"]


def _pattern(db, pattern="～たばかり", level=4, examples=(), category=None):
    from app.services.grammar_norm import normalize
    g = GrammarPattern(pattern=pattern, normalized=normalize(pattern), reading=pattern.strip("～"), meaning_id="baru saja", formation="V-た",
                       jlpt_level=level, level_source=GrammarLevelSource.SEED, origin=ContentOrigin.USER, category=category,
                       verification_status=VerificationStatus.VERIFIED, examples=[{"ja": e, "id": "arti"} for e in examples])
    db.add(g)
    db.commit()
    return g


def _grammar_scope(g):
    return {"kind": "grammar", "material": f"grammar:{g.id}", "grammar_id": str(g.id)}


@pytest.fixture
def tabakari(client, db):
    register(client, "materi@example.com")
    g = _pattern(db)
    _pattern(db, "～ばかりに", 2)
    ids = {
        "fill": _question(client, "GRAMMAR", "日本に来た（　）で、まだ友だちがいない。", ["ばかり", "ところ", "まま", "ほど"], question_type="fill_blank"),
        "option": _question(client, "GRAMMAR", "駅に着いた（　）、電話をください。", ["ら", "ばかり", "のに", "まで"], question_type="fill_blank"),
        "order": _question(client, "GRAMMAR", "この時計は ＿＿ ＿＿ ★ ＿＿ もう壊れた。", ["買った", "先週", "なのに", "ばかり"], question_type="sentence_order"),
        "te": _question(client, "GRAMMAR", "弟はゲームをして（　）いる。", ["ばかり", "ところ", "まま", "ほど"], question_type="fill_blank"),
        "ni": _question(client, "GRAMMAR", "一言多かった（　）、けんかになった。", ["ばかりに", "ところ", "まま", "ほど"], question_type="fill_blank"),
        "other": _question(client, "GRAMMAR", "雨が（　）、行きません。", ["降れば", "降る", "降って", "降ろう"], question_type="fill_blank"),
    }
    return g, ids


def test_overview_groups_and_hides_the_key(client, tabakari):
    g, ids = tabakari
    r = client.post(f"{API}/overview", json=_grammar_scope(g))
    assert r.status_code == 200, r.text
    d = r.json()
    assert {f["key"]: f["all"] for f in d["forms"]} == {"fill": 2, "order": 1, "passage": 0}
    assert {o["key"]: o["count"] for o in d["origins"]} == {"answer": 2, "option": 1}
    assert all(o["sample"] is None for o in d["origins"])  # belum dijawab, jadi tidak ada kalimat yang membocorkan kunci
    assert d["open"] is None


def test_start_answer_redo_and_scores(client, tabakari):
    g, ids = tabakari
    base = _grammar_scope(g) | {"title": "〜たばかり", "level": 4}
    s = client.post(f"{API}/start", json=base | {"mix": {"fill": 2, "order": 1}})
    assert s.status_code == 201, s.text
    s = s.json()
    assert {q["question_id"] for q in s["items"]} == {ids["fill"], ids["option"], ids["order"]}
    assert client.post(f"{API}/overview", json=_grammar_scope(g)).json()["open"]["session_id"] == s["id"]
    for q in s["items"]:
        pick = q["options"][0 if q["question_id"] == ids["fill"] else 3]["id"]
        assert client.post(f"/api/v1/practice/sessions/{s['id']}/answers", json={"question_id": q["question_id"], "option_id": pick}).status_code == 200
    assert client.post(f"/api/v1/practice/sessions/{s['id']}/submit").status_code == 200
    d = client.post(f"{API}/overview", json=_grammar_scope(g)).json()
    assert d["open"] is None
    assert {f["key"]: (f["new"], f["wrong"]) for f in d["forms"]} == {"fill": (0, 1), "order": (0, 1), "passage": (0, 0)}
    sample = next(o for o in d["origins"] if o["key"] == "answer")["sample"]
    assert sample["before"].endswith("来") and "ばかり" in sample["hit"]
    score = client.get(f"{API}/scores", params={"kind": "grammar"}).json()
    assert [(x["material"], x["correct"], x["total"]) for x in score] == [(f"grammar:{g.id}", 1, 3)]
    # Hanya yang salah, dan mengulangnya tidak menimpa nilai
    w = client.post(f"{API}/start", json=base | {"source": "wrong", "count": 10}).json()
    assert {q["question_id"] for q in w["items"]} == {ids["option"], ids["order"]}
    r = client.post(f"{API}/start", json=base | {"redo": [ids["order"], ids["other"]]}).json()
    assert [q["question_id"] for q in r["items"]] == [ids["order"]]
    client.post(f"/api/v1/practice/sessions/{r['id']}/submit")
    assert client.get(f"{API}/scores", params={"kind": "grammar"}).json()[0]["total"] == 3
    assert client.post(f"{API}/start", json=base | {"source": "new"}).status_code == 422


def test_feedback_at_the_end_keeps_the_key(client, tabakari):
    g, ids = tabakari
    s = client.post(f"{API}/start", json=_grammar_scope(g) | {"title": "x", "level": 4, "count": 1, "feedback": "end"}).json()
    q = s["items"][0]
    a = client.post(f"/api/v1/practice/sessions/{s['id']}/answers", json={"question_id": q["question_id"], "option_id": q["options"][0]["id"]}).json()
    assert a["items"][0]["answer"]["is_correct"] is None
    d = client.post(f"{API}/overview", json=_grammar_scope(g)).json()
    assert sum(f["wrong"] for f in d["forms"]) == 0 and sum(f["new"] for f in d["forms"]) == 3


def test_words(client):
    register(client, "kata@example.com")
    _question(client, "KANJI", "毎日学校に通う。", ["かよう", "とおう", "つうう", "かう"], target_text="通う", question_type="kanji_reading")
    _question(client, "VOCABULARY", "駅まで（　）。", ["通った", "食べた", "見た", "寝た"], question_type="context")
    _question(client, "VOCABULARY", "通りを歩いて（　）。", ["いく", "食べた", "見た", "寝た"], question_type="context")
    k = client.post(f"{API}/overview", json={"kind": "kanji", "material": "kanji:1-1", "keys": ["通", "学"]}).json()
    assert {f["key"]: f["all"] for f in k["forms"]} == {"reading": 1, "writing": 0, "context": 1}
    v = client.post(f"{API}/overview", json={"kind": "vocabulary", "material": "vocabulary:1-1", "keys": ["通う"]}).json()
    assert {f["key"]: f["all"] for f in v["forms"]} == {"reading": 1, "context": 1, "paraphrase": 0, "usage": 0}


def test_reading_lines(client):
    register(client, "baca@example.com")
    text = "図書館は駅の前にあります。月曜日は休みです。本は二週間借りられます。"
    _question(client, "READING", "「それ」とは何か。", ["本", "駅", "月曜日", "二週間"], passage_ja=text)
    body = {"kind": "reading", "material": "reading:n4-1", "lines": ["月曜日は休みです。"], "keys": []}
    d = client.post(f"{API}/overview", json=body).json()
    assert {f["key"]: f["all"] for f in d["forms"]} == {"content": 0, "pointing": 1, "gist": 0}
    d = client.post(f"{API}/overview", json=body | {"lines": [], "keys": ["図書館", "週間"]}).json()
    assert d["origins"][0]["key"] == "text"


def test_cloze_uses_library_sentences(client, db):
    register(client, "drill@example.com")
    g = _pattern(db, examples=["さっき起きたばかりです。"], category="waktu")
    for p in ("～ところだ", "～まま", "～ほど"):
        _pattern(db, p, category="waktu")
    d = client.get(f"{API}/cloze/{g.id}").json()["items"]
    assert len(d) == 1 and d[0]["own"] and d[0]["meaning_id"] == "arti"
    assert d[0]["before"] + d[0]["options"][d[0]["answer"]] + d[0]["after"] == "さっき起きたばかりです。"
    assert len(set(d[0]["options"])) == 4


def test_scope_is_checked(client):
    register(client, "cek@example.com")
    assert client.post(f"{API}/overview", json={"kind": "grammar", "material": "grammar:x"}).status_code == 422
    assert client.post(f"{API}/overview", json={"kind": "kanji", "material": "grammar:x", "keys": ["通"]}).status_code == 422


@pytest.mark.parametrize("name,found", [("Soal JFT A2", True), ("JFT_Paket1.pdf", True), ("jft-basic", True), ("Soal N4", False), ("ajftb", False)])
def test_jft_name(name, found):
    assert bool(exam_program.JFT.search(name)) is found


def test_questions_follow_the_program(client, tabakari, db):
    """Siswa program JFT hanya mendapat soal JFT, siswa program JLPT hanya soal JLPT, dan tanpa keduanya tidak mendapat soal ujian."""
    g, ids = tabakari
    admin = db.scalar(select(User).where(User.email == "materi@example.com"))
    parent = MediaFolder(owner_id=admin.id, name="Soal JFT")
    db.add(parent)
    db.flush()
    child = MediaFolder(owner_id=admin.id, name="Grammar", parent_id=parent.id)
    db.add(child)
    db.flush()
    db.execute(update(Question).where(Question.id == uuid.UUID(ids["order"])).values(folder_id=child.id))
    # Soal guru terlihat siswa lain setelah dimiliki MANABI
    db.execute(update(Question).values(owner_id=None))
    db.commit()

    def count(exam):
        r = client.post(f"{API}/overview", json=_grammar_scope(g) | {"exam": exam})
        return sum(f["all"] for f in r.json()["forms"]) if r.status_code == 200 else r.status_code

    assert client.get(f"{API}/exams").json() == ["jlpt", "jft"]
    assert (count("jlpt"), count("jft")) == (2, 1)
    # Latihan JFT yang belum selesai tidak muncul di Soal JLPT
    s = client.post(f"{API}/start", json=_grammar_scope(g) | {"exam": "jft", "title": "x", "level": 4}).json()
    assert [q["question_id"] for q in s["items"]] == [ids["order"]]
    assert client.post(f"{API}/overview", json=_grammar_scope(g)).json()["open"] is None

    for programs, expected in ((["jlpt"], (2, 403)), (["jft"], (403, 1)), (["jlpt", "jft"], (2, 1)), (["kanji"], (403, 403))):
        email = f"siswa-{'-'.join(programs)}@example.com"
        register_student(client, email)
        uid = db.scalar(select(User.id).where(User.email == email))
        db.add_all([Enrollment(user_id=uid, program=p, status=EnrollmentStatus.ACTIVE) for p in programs])
        db.commit()
        assert client.get(f"{API}/exams").json() == [p for p in programs if p != "kanji"]
        assert (count("jlpt"), count("jft")) == expected
