"""Ruang Belajar (docs/127): catatan bantuan, petunjuk tanpa kunci, naskah audio, dan mengulang soal."""
import uuid

from sqlalchemy import update

from app.models import ExamSession, Question, QuestionExplanation
from app.models.enums import ContentOrigin, ExplanationKind
from tests.conftest import register
from tests.test_practice import P, _make, _opt


def _session(client, n=2, **kw):
    ids = _make(client, n, **kw)
    s = client.post(f"{P}/sessions", json={"mode": "learning", "count": 10}).json()
    return s, ids


def _explain(db, qid, kind, content):
    db.add(QuestionExplanation(question_id=uuid.UUID(qid), kind=kind, language="id", content=content,
                               origin=ContentOrigin.AI_GENERATED))
    db.commit()


def _post(client, s, path, **body):
    return client.post(f"{P}/sessions/{s['id']}/study/{path}", json=body)


def test_help_then_retry_climbs_one_step_at_a_time(client):
    register(client)
    s, _ = _session(client)
    a, b = s["items"]
    qa, qb = a["question_id"], b["question_id"]
    assert _post(client, s, "retry", question_id=qa, option_id=_opt(a, 1)).status_code == 409  # belum dijawab
    s = _post(client, s, "help", question_id=qa).json()
    assert s["config"]["study"] == {qa: {"help": True}}
    for item, pos in ((a, 1), (b, 2)):
        s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": item["question_id"], "option_id": _opt(item, pos)}).json()
    assert s["status"] == "submitted" and s["correct_count"] == 1
    # sesudah dijawab, membuka bantuan tidak mengubah catatan
    assert qb not in _post(client, s, "help", question_id=qb).json()["config"]["study"]

    def retry(item, pos, helped=False):
        r = _post(client, s, "retry", question_id=item["question_id"], option_id=_opt(item, pos), helped=helped)
        assert r.status_code == 200, r.text
        return r.json()["config"]["study"][item["question_id"]]["state"]

    assert retry(b, 1) == "helped"  # tadi salah
    assert retry(b, 1, helped=True) == "helped"
    assert retry(b, 1) == "alone"
    assert retry(b, 3) == "again"
    assert retry(a, 1) == "alone"  # tadi benar dengan bantuan
    # jawaban pertama dan nilainya tidak berubah
    assert client.get(f"{P}/sessions/{s['id']}").json()["correct_count"] == 1


def test_hints_never_show_the_answer(client, db):
    register(client)
    s, _ = _session(client, 1)
    it = s["items"][0]
    qid = it["question_id"]
    key = it["options"][0]["text_ja"]
    _explain(db, qid, ExplanationKind.EXAM_STRATEGY, {"key_points": [f"Jawabannya {key}", "Lihat akhir kalimat."]})
    _explain(db, qid, ExplanationKind.DISTRACTORS, {"options": [
        {"position": 1, "note_id": "Ini yang benar."}, {"position": 2, "note_id": f"Seharusnya {key}."}, {"position": 4, "note_id": "Tidak cocok dengan です."}]})
    one = _post(client, s, "hint", question_id=qid, step=1).json()
    assert one["total"] == 3 and [h["kind"] for h in one["hints"]] == ["look"]
    r = _post(client, s, "hint", question_id=qid, step=3).json()["hints"]
    assert [h["kind"] for h in r] == ["look", "point", "strike"]
    assert r[1]["text"] == "Lihat akhir kalimat."
    assert r[2]["option_id"] == _opt(it, 4) and r[2]["text"] == "Tidak cocok dengan です."
    assert key not in str(r)
    s = client.get(f"{P}/sessions/{s['id']}").json()
    assert s["config"]["study"][qid]["help"] is True and s["items"][0]["why_options"] == {}
    s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": qid, "option_id": _opt(it, 3)}).json()
    assert s["items"][0]["why_options"][_opt(it, 4)] == "Tidak cocok dengan です."


def test_three_options_keep_two(client):
    register(client)
    r = client.post("/api/v1/questions", json={"category": "grammar", "stem_ja": "これは（　　）です。",
                                               "options": [{"text_ja": x} for x in "あいう"], "correct_position": 2, "difficulty": 3})
    assert r.status_code == 201, r.text
    s = client.post(f"{P}/sessions", json={"mode": "learning", "count": 10}).json()
    r = _post(client, s, "hint", question_id=s["items"][0]["question_id"], step=3).json()
    assert [h["kind"] for h in r["hints"]] == ["look", "strike"] and r["total"] == 2


def test_script_and_guards(client, db):
    register(client)
    s, ids = _session(client, 1, category="listening")
    if not s.get("items"):  # soal listening tanpa audio tidak masuk sesi biasa
        s, ids = _session(client, 1)
    qid = s["items"][0]["question_id"]
    db.execute(update(Question).where(Question.id == uuid.UUID(qid)).values(category="listening", passage_ja="すみません、駅はどこですか。"))
    db.commit()
    assert client.get(f"{P}/sessions/{s['id']}").json()["items"][0]["passage_ja"] is None
    assert _post(client, s, "script", question_id=qid).json() == {"text": "すみません、駅はどこですか。"}
    assert client.get(f"{P}/sessions/{s['id']}").json()["config"]["study"][qid]["help"] is True
    assert _post(client, s, "help", question_id=str(uuid.uuid4())).status_code == 404
    # mode ujian: tidak ada bantuan
    db.execute(update(ExamSession).values(mode="exam"))
    db.commit()
    for path in ("help", "hint", "script"):
        assert _post(client, s, path, question_id=qid).status_code == 409


def test_other_student_is_shut_out(client):
    register(client)
    s, _ = _session(client, 1)
    client.cookies.clear()
    register(client, "lain@example.com")
    assert _post(client, s, "help", question_id=s["items"][0]["question_id"]).status_code == 404


def test_script_inside_the_explanation(client, db):
    """Paket simulasi menulis naskahnya di akhir penjelasan (docs/210): dibaca sebagai naskah, datanya tidak diubah."""
    from app.services import audio_script
    assert audio_script.split("Karena A.\n\nNaskah audio:\n男：はい。\n女：いいえ。") == ("Karena A.", "男：はい。\n女：いいえ。")
    assert audio_script.split("Naskah audio: tidak ada") == ("Naskah audio: tidak ada", "")
    assert audio_script.heard(True, "すでにある", "x\nNaskah audio:\ny") == ("すでにある", "x\nNaskah audio:\ny")
    assert audio_script.heard(False, None, "x\nNaskah audio:\ny") == (None, "x\nNaskah audio:\ny")
    register(client)
    s, _ = _session(client, 1)
    qid = s["items"][0]["question_id"]
    db.execute(update(Question).where(Question.id == uuid.UUID(qid)).values(category="listening", passage_ja=None))
    db.execute(update(QuestionExplanation).where(QuestionExplanation.question_id == uuid.UUID(qid), QuestionExplanation.kind == ExplanationKind.CORRECT_ANSWER)
               .values(content={"text": "Karena dia terlambat.\n\nNaskah audio:\n男：おそいですね。\n女：すみません。"}))
    db.commit()
    if not db.query(QuestionExplanation).filter_by(question_id=uuid.UUID(qid), kind=ExplanationKind.CORRECT_ANSWER, language="id").count():
        _explain(db, qid, ExplanationKind.CORRECT_ANSWER, {"text": "Karena dia terlambat.\n\nNaskah audio:\n男：おそいですね。\n女：すみません。"})
    item = client.get(f"{P}/sessions/{s['id']}").json()["items"][0]
    assert item["passage_ja"] is None and item["explanation"] is None  # sebelum dijawab tetap tertutup
    assert _post(client, s, "script", question_id=qid).json() == {"text": "男：おそいですね。\n女：すみません。"}
    client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": qid, "option_id": item["options"][0]["id"]})
    item = client.get(f"{P}/sessions/{s['id']}").json()["items"][0]
    assert item["passage_ja"] == "男：おそいですね。\n女：すみません。" and item["explanation"] == "Karena dia terlambat."
