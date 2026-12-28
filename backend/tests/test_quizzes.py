"""Kuis berbantuan AI di Tambah Materi (docs/131)."""
import io
import uuid

import numpy as np
import pytest
import soundfile as sf

from app.ai.providers import get_provider
from app.ai.quiz import KINDS, QuizQuestion, kinds_for
from app.core.config import get_settings
from app.models import GrammarPattern, LearningMaterial, MediaAsset, Question, QuestionExplanation, QuizDraft
from app.models.enums import ContentOrigin, ExplanationKind
from app.services import exam_program, question_kind, quiz_service, tts
from tests.conftest import register, register_admin

URL = "/api/v1/admin/quizzes"


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


def _make(client, **kw):
    body = {"exam": "jlpt", "jlpt_level": 3, "category": "grammar", "kinds": ["fill_blank", "sentence_order"], "topic": "～たい", "count": 6, **kw}
    r = client.post(URL, json=body)
    assert r.status_code == 201, r.text
    return client.get(f"{URL}/{r.json()['id']}").json()


def _ok(r):
    assert r.status_code == 200, r.text
    return r.json()


def test_kinds_same_as_exam_format():
    """Jenis soal di sini harus dikenal susunan ujian otomatis. Yang memakai gambar atau dua bacaan tidak ditawarkan."""
    for exam, groups in (("jlpt", question_kind.JLPT), ("jft", question_kind.JFT)):
        for cat, kinds in groups.items():
            assert set(kinds_for(exam, cat)) <= set(kinds)
            assert kinds_for(exam, cat)
    for k, v in KINDS.items():
        blank = "（　　）" if v.blank else ""
        f = question_kind.Facts(category=v.category, question_type=k, prompt=v.prompt, stem=blank)
        assert question_kind.written_kind(f, jft=k in kinds_for("jft", v.category)) == k


def test_admin_only(client, mock_ai):
    register(client)
    assert client.get(URL).status_code == 403
    assert client.post(URL, json={"exam": "jlpt", "jlpt_level": 3, "category": "grammar", "kinds": ["fill_blank"]}).status_code == 403


def test_write_review_publish(client, db, mock_ai):
    g = GrammarPattern(pattern="～たい", reading="たい", formation="Vます + たい", meaning_id="ingin", jlpt_level=5, origin=ContentOrigin.SOURCE)
    db.add(g)
    db.commit()
    register_admin(client)
    d = _make(client)
    assert d["status"] == "draft" and d["total"] == 6 and d["checked"] == 0 and d["error"] is None
    assert [x["kind"] for x in d["items"]] == ["fill_blank", "sentence_order"] * 3
    assert not any(i["level"] == "error" for x in d["items"] for i in x["issues"]), d["items"]
    # Kunci soal ★ dihitung dari susunannya setelah pilihannya diacak
    star = next(x for x in d["items"] if x["kind"] == "sentence_order")
    assert star["full_ja"].endswith("日本へ友だちといっしょに行きたいです。") and star["options"][star["answer"] - 1] == "行き"
    # Pemeriksaan kedua: yang berbeda ditandai, tidak diubah
    assert {x["key_check"]["state"] for x in d["items"]} == {"match", "differ"}
    assert any(i["code"] == "key_differs" for i in d["items"][0]["issues"])
    # Belum ada yang diperiksa guru: tidak bisa terbit, dan Question Bank masih kosong
    assert client.post(f"{URL}/{d['id']}/publish").json()["error"]["code"] == "nothing_ready"
    assert db.query(Question).count() == 0

    ids = [x["id"] for x in d["items"]]
    d = _ok(client.post(f"{URL}/{d['id']}/check", json={"ids": ids[:4], "checked": True}))
    assert d["checked"] == 4
    d = _ok(client.post(f"{URL}/{d['id']}/publish"))
    assert d["status"] == "published" and d["published"] == 4 and d["record_id"]
    qs = db.query(Question).all()
    assert len(qs) == 4 and all(q.answer_origin == "user_verified" and q.verification_status == "verified" for q in qs)
    assert all([p.pattern for p in q.grammar_patterns] == ["～たい"] for q in qs)
    notes = db.query(QuestionExplanation).filter_by(kind=ExplanationKind.DISTRACTORS).all()
    assert len(notes) == 4 and all(n.origin == "ai_generated" and n.llm_model for n in notes)
    for q in qs:
        right = next(o for o in q.options if o.is_correct)
        note = next(n for n in notes if n.question_id == q.id).content["options"][right.position - 1]["note_id"]
        assert right.text_ja in note     # catatan ikut pindah saat pilihan diacak
    # Soal yang sudah terbit terkunci, sisanya masih bisa ditinjau dan menyusul
    assert client.delete(f"{URL}/{d['id']}/items/{ids[0]}").status_code == 409
    assert client.delete(f"{URL}/{d['id']}").status_code == 409
    client.post(f"{URL}/{d['id']}/check", json={"ids": ids[4:], "checked": True})
    assert _ok(client.post(f"{URL}/{d['id']}/publish"))["published"] == 6

    cell = next(c for c in client.get(f"{URL}/shelf").json() if c["category"] == "grammar")
    assert cell == {"exam": "jlpt", "level": 3, "category": "grammar", "questions": 6}
    # Terlihat siswa, lalu hilang setelah ditarik, dan bisa diterbitkan lagi
    register(client, email="siswa@example.com")
    qid = str(qs[0].id)
    assert client.get(f"/api/v1/questions/{qid}").status_code == 200
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert _ok(client.post(f"{URL}/{d['id']}/withdraw"))["status"] == "withdrawn"
    assert client.get(f"{URL}/shelf").json() == []
    assert _ok(client.post(f"{URL}/{d['id']}/more", json={"count": 1}))["status"] == "writing"
    assert client.get(f"{URL}/{d['id']}").json()["status"] == "withdrawn"
    assert _ok(client.post(f"{URL}/{d['id']}/publish"))["status"] == "published"


def test_jft_quiz_is_recognised_as_jft(client, db, mock_ai):
    register_admin(client)
    d = _make(client, exam="jft", jlpt_level=4, category="reading", kinds=["content", "information_search"], count=2, topic="", title="Pesan di tempat kerja")
    client.post(f"{URL}/{d['id']}/check", json={"ids": [x["id"] for x in d["items"]], "checked": True})
    _ok(client.post(f"{URL}/{d['id']}/publish"))
    assert db.query(Question).filter(exam_program.is_jft(db)).count() == 2
    assert client.get(f"{URL}/shelf").json()[0]["exam"] == "jft"


def test_edit_resets_review(client, mock_ai):
    register_admin(client)
    d = _make(client, kinds=["fill_blank"], count=2)
    x = d["items"][1]
    client.post(f"{URL}/{d['id']}/check", json={"ids": [x["id"]], "checked": True})
    body = {k: x[k] for k in ("kind", "passage_ja", "stem_ja", "target_text", "options", "answer", "translation_id", "explanation_id", "option_notes", "key_point")}
    same = _ok(client.put(f"{URL}/{d['id']}/items/{x['id']}", json=body))["items"][1]
    assert same["checked"] and not same["edited"]
    got = _ok(client.put(f"{URL}/{d['id']}/items/{x['id']}", json={**body, "stem_ja": "明日、学校があります。"}))["items"][1]
    assert not got["checked"] and got["edited"] and got["key_check"]["state"] == "none"
    assert [i["code"] for i in got["issues"]] == ["no_blank"]
    r = client.post(f"{URL}/{d['id']}/check", json={"ids": [x["id"]], "checked": True})
    assert r.status_code == 422 and r.json()["error"]["code"] == "item_has_errors"
    # Kunci soal yang diubah bisa diperiksa lagi
    assert _ok(client.post(f"{URL}/{d['id']}/recheck"))["items"][1]["key_check"]["state"] != "none"
    # Ganti satu soal: tempatnya sama, isinya baru
    new = _ok(client.post(f"{URL}/{d['id']}/items/{x['id']}/rewrite", json={"note": "lebih mudah"}))
    assert len(new["items"]) == 2 and new["items"][1]["id"] == x["id"] and not new["items"][1]["edited"]
    assert len(_ok(client.delete(f"{URL}/{d['id']}/items/{x['id']}"))["items"]) == 1


def test_manual_quiz_without_ai(client, db):
    register_admin(client)
    assert client.get(f"{URL}/setup").json()["ai"] is False
    base = {"exam": "jlpt", "jlpt_level": 5, "category": "kanji", "kinds": ["kanji_reading"]}
    assert client.post(URL, json={**base, "count": 5}).json()["error"]["code"] == "ai_not_configured"
    assert client.post(URL, json={**base, "kinds": ["fill_blank"], "count": 0}).status_code == 422
    d = client.post(URL, json={**base, "count": 0}).json()
    x = d["items"][0]
    assert d["status"] == "draft" and {i["code"] for i in x["issues"]} >= {"no_stem", "empty_option"}
    _ok(client.put(f"{URL}/{d['id']}/items/{x['id']}", json={
        "kind": "kanji_reading", "stem_ja": "山へ行きます。", "target_text": "山", "options": ["やま", "かわ", "うみ", "そら"], "answer": 1, "explanation_id": "山 dibaca やま."}))
    _ok(client.post(f"{URL}/{d['id']}/check", json={"ids": [x["id"]], "checked": True}))
    _ok(client.post(f"{URL}/{d['id']}/publish"))
    e = db.query(QuestionExplanation).filter_by(kind=ExplanationKind.CORRECT_ANSWER).one()
    assert e.origin == "user"
    # Soal yang sama di kuis lain diberi tahu
    d2 = client.post(URL, json={**base, "count": 0}).json()
    got = _ok(client.put(f"{URL}/{d2['id']}/items/{d2['items'][0]['id']}", json={
        "kind": "kanji_reading", "stem_ja": "山へ行きます。", "target_text": "山", "options": ["やま", "かわ", "うみ", "そら"], "answer": 1}))
    assert {i["code"] for i in got["items"][0]["issues"]} == {"no_explanation", "already_exists"}
    assert client.delete(f"{URL}/{d2['id']}").status_code == 204


def test_listening_needs_voice(client, db, mock_ai, monkeypatch, tmp_path):
    register_admin(client)
    d = _make(client, category="listening", kinds=["listening_task", "quick_response"], count=2, topic="会議")
    assert all("no_audio" in [i["code"] for i in x["issues"]] for x in d["items"]) and len(d["items"][1]["options"]) == 3
    r = client.post(f"{URL}/{d['id']}/check", json={"ids": [d["items"][0]["id"]], "checked": True})
    assert r.status_code == 422
    assert client.post(f"{URL}/{d['id']}/audio").json()["error"]["code"] == "voice_off"

    said = []

    def fake(text, voice="male", speed=1.0, level=None):
        said.append((voice, text))
        buf = io.BytesIO()
        sf.write(buf, np.sin(np.linspace(0, 900, 12000)).astype("float32") * 0.3, 24000, format="WAV")
        return buf.getvalue()

    monkeypatch.setattr(tts, "enabled", lambda: True)
    monkeypatch.setattr(tts, "synthesize", fake)
    assert _ok(client.post(f"{URL}/{d['id']}/audio"))["voicing"] is True
    d = client.get(f"{URL}/{d['id']}").json()
    assert d["voicing"] is False and all(x["audio"]["seconds"] > 1 for x in d["items"]) and d["error"] is None
    assert said[0][0] == "female" and said[1][0] == "male" and "何と言っていますか" in said[-3][1] + said[2][1]
    # Audio kuis bukan materi, jadi tidak memenuhi daftar Content Studio
    assert client.get("/api/v1/content-studio/items").json()["total"] == 0
    # Naskah berubah = audio lama dihapus
    x = d["items"][0]
    keep = {k: x[k] for k in ("kind", "stem_ja", "options", "answer", "explanation_id")}
    d = _ok(client.put(f"{URL}/{d['id']}/items/{x['id']}", json={**keep, "passage_ja": "男：明日は休みです。"}))
    assert d["items"][0]["audio"] is None and db.query(MediaAsset).count() == 1
    client.post(f"{URL}/{d['id']}/audio")
    client.post(f"{URL}/{d['id']}/check", json={"ids": [i["id"] for i in d["items"]], "checked": True})
    _ok(client.post(f"{URL}/{d['id']}/publish"))
    assert db.query(Question).filter(Question.audio_asset_id.is_not(None)).count() == 2
    assert db.query(LearningMaterial).count() == 0


def test_partial_failure_keeps_questions(client, db, mock_ai, monkeypatch):
    register_admin(client)
    real, calls = quiz_service._write, []

    def flaky(*a, **k):
        calls.append(1)
        if len(calls) > 1:
            raise quiz_service._err(503, "ai_down", "AI sedang sibuk.")
        return real(*a, **k)

    monkeypatch.setattr(quiz_service, "_write", flaky)
    d = _make(client, count=10)
    assert d["status"] == "draft" and d["total"] == 4 and d["error"] == "AI sedang sibuk."
    monkeypatch.setattr(quiz_service, "_write", lambda *a, **k: ([], "m"))
    d = _make(client, count=5)
    assert d["status"] == "failed" and d["total"] == 0 and d["error"]


def test_shuffle_keeps_answer_and_strips_numbers():
    for _ in range(20):
        x = quiz_service._clean(QuizQuestion(kind="context", passage_ja="", stem_ja="（　　）です。", target_text="", options=["1. あ", "② い", "う", "え"], answer=2, order=[],
                                             translation_id="", explanation_id="x", option_notes=["a", "i", "u", "e"], key_point=""), "context")
        assert x["options"][x["answer"] - 1] == "い" and x["option_notes"][x["answer"] - 1] == "i" and sorted(x["options"]) == ["あ", "い", "う", "え"]


def test_source_material(client, db, mock_ai):
    register_admin(client)
    r = client.post(URL, json={"exam": "jlpt", "jlpt_level": 3, "category": "grammar", "kinds": ["fill_blank"], "source_material_id": str(uuid.uuid4()), "count": 2})
    assert r.status_code == 404
    assert db.query(QuizDraft).count() == 0
