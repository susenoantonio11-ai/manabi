"""Penjelasan jawaban yang belum ada: dihitung, ditulis AI, disetujui admin (docs/134)."""
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import ExplanationDraft, MediaAsset, Question, QuestionExplanation, QuestionOption
from app.models.enums import AnswerOrigin, Category, ContentOrigin, ExplanationKind, MediaKind, SourceType, VerificationStatus
from app.services import explanation_drafts as svc
from tests.conftest import register, register_admin

URL = "/api/v1/admin/explanations"


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


def _q(db, stem, category=Category.GRAMMAR, why=None, key=2, **kw):
    q = Question(category=category, stem_ja=stem, source_type=SourceType.MANUAL, answer_origin=AnswerOrigin.USER_VERIFIED,
                 verification_status=VerificationStatus.VERIFIED, **kw)
    q.options = [QuestionOption(position=i, text_ja=t, is_correct=i == key) for i, t in enumerate(["会議の話二", "会議の話一", "会議の話三", "会議の話四"], 1)]
    db.add(q)
    db.flush()
    if why is not None:
        db.add(QuestionExplanation(question_id=q.id, kind=ExplanationKind.CORRECT_ANSWER, language="id", content=why, origin=ContentOrigin.AI_GENERATED))
    db.commit()
    return q.id


def _ok(r):
    assert r.status_code == 200, r.text
    return r.json()


def _why(db, qid):
    db.expire_all()
    return {e.kind: e for e in db.query(QuestionExplanation).filter_by(question_id=qid)}


def _sum(o, key):
    return sum(c[key] for c in o["cells"])


def test_admin_only(client, db, mock_ai):
    register(client)
    qid = _q(db, "学校へ（　　）。")
    for method, path in (("get", ""), ("get", "/drafts"), ("post", "/write"), ("post", "/approve"), ("post", "/stop"), ("put", f"/drafts/{qid}"), ("delete", f"/drafts/{qid}")):
        assert getattr(client, method)(URL + path).status_code == 403, path


def test_count_write_approve(client, db, mock_ai):
    register_admin(client)
    ids = [_q(db, f"明日（　　）{i}。") for i in range(6)]
    _q(db, "もう説明がある（　　）。", why={"text": "Sudah ada."})
    stale = _q(db, "前の説明（　　）。", why={"text": "Untuk soal lama.", "stale": True})
    mute = _q(db, "話を聞いてください。", Category.LISTENING, audio_asset_id=_audio(db))
    bare = _q(db, "筆者の考えはどれか。", Category.READING)
    _q(db, "消した（　　）。", deleted_at=datetime.now(UTC))
    o = _ok(client.get(URL))
    assert (_sum(o, "total"), _sum(o, "missing"), _sum(o, "todo"), _sum(o, "open")) == (10, 9, 7, 9)
    assert (_sum(o, "no_script"), _sum(o, "no_passage"), o["ready"]) == (1, 1, 0)

    o = _ok(client.post(f"{URL}/write", json={"category": "grammar", "count": 50}))
    assert o["working"] == 7
    o = _ok(client.get(URL))
    assert (o["working"], o["ready"], o["failed"], _sum(o, "todo"), _sum(o, "missing")) == (0, 7, 0, 0, 9)
    # Belum disetujui: tidak ada satu pun yang masuk ke data siswa
    assert db.query(QuestionExplanation).count() == 2
    page = _ok(client.get(f"{URL}/drafts?limit=50"))
    assert page["total"] == 7 and {x["question_id"] for x in page["items"]} == {str(i) for i in [*ids, stale]}
    states = [x["key_check"]["state"] for x in page["items"]]
    assert set(states) == {"match", "differ"} and len(page["good"]) == states.count("match")
    assert _ok(client.get(f"{URL}/drafts?look=true"))["total"] == states.count("differ")
    assert all("会議の話一" in x["explanation_id"] and len(x["option_notes"]) == 4 for x in page["items"])

    good = page["good"]
    assert _ok(client.post(f"{URL}/approve", json={"ids": good})) == {"approved": len(good), "skipped": []}
    e = _why(db, uuid.UUID(good[0]))
    assert e[ExplanationKind.CORRECT_ANSWER].verification_status == VerificationStatus.VERIFIED
    assert e[ExplanationKind.CORRECT_ANSWER].origin == ContentOrigin.AI_GENERATED
    assert e[ExplanationKind.DISTRACTORS].content["options"][1] == {"position": 2, "note_id": "[MOCK] Catatan pilihan 2."}
    assert e[ExplanationKind.EXAM_STRATEGY].content["key_points"] and e[ExplanationKind.TRANSLATION_ID].content["text"]
    o = _ok(client.get(URL))
    assert _sum(o, "missing") == 9 - len(good) and o["ready"] == 7 - len(good)
    assert _ok(client.post(f"{URL}/approve", json={"ids": good[:1]}))["skipped"][0]["code"] == "gone"
    # Tanpa naskah atau bacaan AI tidak menulis, tetapi guru tetap bisa
    assert client.post(f"{URL}/write", json={"category": "listening", "count": 5}).json()["error"]["code"] == "nothing_to_write"
    _ok(client.post(f"{URL}/write", json={"category": "listening", "count": 5, "ai": False}))
    assert client.post(f"{URL}/drafts/{mute}/rewrite", json={}).json()["error"]["code"] == "no_source"
    assert _ok(client.post(f"{URL}/approve", json={"ids": [str(mute)]}))["skipped"][0]["code"] == "empty"
    d = _ok(client.put(f"{URL}/drafts/{mute}", json={"explanation_id": "Ditulis guru.", "option_notes": ["", "benar", "", ""]}))
    assert d["edited"] and not d["by_ai"]
    assert _ok(client.post(f"{URL}/approve", json={"ids": [str(mute)]}))["approved"] == 1
    assert _why(db, mute)[ExplanationKind.CORRECT_ANSWER].origin == ContentOrigin.USER
    assert not _why(db, bare)


def _audio(db):
    a = MediaAsset(owner_id=_admin(db), kind=MediaKind.AUDIO, title="a", filename="a.mp3", mime_type="audio/mpeg", size_bytes=1, storage_backend="local", storage_key=uuid.uuid4().hex)
    db.add(a)
    db.commit()
    return a.id


def _admin(db):
    from app.models import User
    return db.query(User.id).scalar()


def test_changed_question_and_existing_explanation(client, db, mock_ai):
    register_admin(client)
    a, b, c = (_q(db, f"昨日（　　）{i}。") for i in range(3))
    _ok(client.post(f"{URL}/write", json={"count": 10}))
    # Kuncinya dibetulkan setelah draf ditulis: draf lama tidak boleh lolos
    q = db.get(Question, a)
    for o in q.options:
        o.is_correct = False
    db.flush()
    q.options[2].is_correct = True
    # Guru lebih dulu menulis penjelasannya sendiri
    db.add(QuestionExplanation(question_id=b, kind=ExplanationKind.CORRECT_ANSWER, language="id", content={"text": "Dari guru."}, origin=ContentOrigin.USER))
    db.commit()
    page = _ok(client.get(f"{URL}/drafts"))
    assert {x["question_id"]: x["changed"] for x in page["items"]} == {str(a): True, str(c): False} and str(a) not in page["good"]
    out = _ok(client.post(f"{URL}/approve", json={"ids": [str(a), str(b)]}))
    assert out["approved"] == 0 and [s["code"] for s in out["skipped"]] == ["changed", "has_explanation"]
    assert _why(db, b)[ExplanationKind.CORRECT_ANSWER].content["text"] == "Dari guru."
    d = _ok(client.post(f"{URL}/drafts/{a}/rewrite", json={"note": "lebih singkat"}))
    assert not d["changed"] and "会議の話三" in d["explanation_id"]
    assert client.delete(f"{URL}/drafts/{c}").status_code == 204
    assert _ok(client.get(URL))["ready"] == 1 and not _why(db, c)


def test_ai_off_and_failures(client, db, monkeypatch, mock_ai):
    register_admin(client)
    ids = [_q(db, f"今日（　　）{i}。") for i in range(12)]
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    assert client.post(f"{URL}/write", json={"count": 5}).json()["error"]["code"] == "ai_not_configured"
    assert _ok(client.get(URL))["ai"] is False
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")

    def down(*a, **kw):
        raise HTTPException(503, detail={"code": "ai_down", "message": "AI sedang sibuk"})
    with monkeypatch.context() as m:
        m.setattr(svc, "_write", down)
        _ok(client.post(f"{URL}/write", json={"count": 12}))
    # Dua kelompok gagal berturut-turut: sisanya dikembalikan
    o = _ok(client.get(URL))
    assert (o["working"], o["failed"], o["error"], _sum(o, "todo")) == (0, 8, "AI sedang sibuk", 12)
    _ok(client.post(f"{URL}/write", json={"count": 12}))
    assert _ok(client.get(URL))["ready"] == 12

    # Backend dimulai ulang di tengah penulisan
    db.expire_all()
    d = db.get(ExplanationDraft, ids[0])
    d.status, d.updated_at = "writing", datetime.now(UTC) - timedelta(minutes=30)
    db.commit()
    o = _ok(client.get(URL))
    assert (o["working"], o["failed"], o["error"]) == (0, 1, svc.STOPPED)


def test_most_missed_first_and_scope(client, db, mock_ai):
    from app.models import UserAnswer
    register_admin(client)
    ids = [_q(db, f"毎日（　　）{i}。") for i in range(3)]
    _q(db, "漢字", Category.KANJI)
    q = db.get(Question, ids[2])
    db.add(UserAnswer(user_id=_admin(db), question_id=q.id, selected_option_id=q.options[0].id, is_correct=False, mode="learning"))
    db.commit()
    _ok(client.post(f"{URL}/write", json={"exam": "jlpt", "category": "grammar", "count": 1}))
    page = _ok(client.get(f"{URL}/drafts"))
    assert [x["question_id"] for x in page["items"]] == [str(ids[2])] and page["items"][0]["wrong"] == 1
    assert client.post(f"{URL}/write", json={"exam": "jft", "count": 1}).json()["error"]["code"] == "nothing_to_write"
