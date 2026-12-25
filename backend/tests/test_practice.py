"""Phase 5: Practice Center (mode umpan balik langsung dan mode ujian) dan Mock Examination."""
import uuid
from datetime import UTC, datetime, timedelta

import pytest

from sqlalchemy import select, update

from app.db.session import SessionLocal
from app.models import ExamSession, LearningProgress, MediaFolder, Question, User
from app.services.srs import quality, sm2
from tests.conftest import promote, register
from tests.test_ai import mock_ai  # noqa: F401  fixture

P = "/api/v1/practice"


def _make(client, n=3, category="grammar", correct=1, **kw):
    ids = []
    for i in range(n):
        body = {"category": category, "stem_ja": f"問題{category}{i}（　　）です。",
                "options": [{"text_ja": f"選択{i}-{j}"} for j in range(1, 5)], "correct_position": correct,
                "difficulty": 3, **kw}
        r = client.post("/api/v1/questions", json=body)
        assert r.status_code == 201, r.text
        ids.append(r.json()["id"])
    return ids


def _opt(item, pos):
    return next(o["id"] for o in item["options"] if o["position"] == pos)


def test_sm2():
    assert sm2(2.5, 0, 0, 5) == (2.6, 1, 1)
    assert sm2(2.6, 1, 1, 4)[1:] == (6, 2)
    assert sm2(2.5, 6, 2, 1) == (1.96, 1, 0)
    assert quality(False, 1000) == 1 and quality(True, 5000) == 5 and quality(True, 120000) == 3


def test_learning_mode_instant_feedback(client, db):
    register(client)
    _make(client, 3)
    _make(client, 1, correct=None)  # tanpa kunci: tidak boleh ikut
    r = client.post(f"{P}/sessions", json={"mode": "learning", "count": 10})
    assert r.status_code == 201, r.text
    s = r.json()
    assert s["total_questions"] == 3 and s["instant_feedback"] is True
    it = s["items"][0]
    assert it["revealed"] is False and it["answer"] is None and it["explanation"] is None
    s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 2),
                                                            "time_spent_ms": 4000}).json()
    it = s["items"][0]
    assert it["revealed"] is True and it["answer"]["is_correct"] is False
    assert it["answer"]["correct_option_id"] == _opt(it, 1)
    # jawaban terkunci
    again = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 1)})
    assert again.status_code == 409
    for item in s["items"][1:]:
        s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": item["question_id"], "option_id": _opt(item, 1)}).json()
    assert s["status"] == "submitted" and s["correct_count"] == 2
    assert s["breakdown"][0]["correct"] == 2
    lp = db.scalars(select(LearningProgress)).all()
    assert len(lp) == 3
    # review: soal yang salah tadi muncul
    rv = client.post(f"{P}/sessions", json={"mode": "review", "count": 10}).json()
    assert rv["total_questions"] >= 1
    assert it["question_id"] in [x["question_id"] for x in rv["items"]]


def test_exam_mode_hides_key_until_submit(client):
    register(client)
    _make(client, 2)
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 2, "time_limit_minutes": 10}).json()
    assert s["instant_feedback"] is False and s["remaining_seconds"] > 500
    it = s["items"][0]
    s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 2)}).json()
    assert s["items"][0]["answer"]["is_correct"] is None and s["items"][0]["answer"]["correct_option_id"] is None
    assert s["correct_count"] is None
    # ganti jawaban boleh sebelum submit
    s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 1)}).json()
    s = client.post(f"{P}/sessions/{s['id']}/mark", json={"question_id": s["items"][1]["question_id"], "marked": True}).json()
    assert s["items"][1]["marked"] is True
    s = client.post(f"{P}/sessions/{s['id']}/submit").json()
    assert s["status"] == "submitted" and s["correct_count"] == 1
    assert s["items"][0]["answer"]["is_correct"] is True
    assert s["items"][1]["answer"]["is_correct"] is False  # tidak dijawab = salah
    assert client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 2)}).status_code == 409


def test_time_limit_enforced_by_server(client, db):
    register(client)
    _make(client, 2)
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 2, "time_limit_minutes": 1}).json()
    row = db.get(ExamSession, s["id"])
    row.started_at = datetime.now(UTC) - timedelta(minutes=5)
    db.commit()
    it = s["items"][0]
    r = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 1)})
    assert r.status_code == 409 and r.json()["error"]["code"] == "session_expired"
    assert client.get(f"{P}/sessions/{s['id']}").json()["status"] == "expired"


def test_unverified_keys_opt_in(client):
    register(client)
    ids = _make(client, 2)
    # jadikan satu soal berkunci saran AI lewat import-like origin
    from app.db.session import SessionLocal
    from app.models import Question
    from app.models.enums import AnswerOrigin
    with SessionLocal() as s:
        q = s.get(Question, ids[0])
        q.answer_origin = AnswerOrigin.AI_SUGGESTED
        s.commit()
    a = client.get(f"{P}/availability").json()
    assert a["total"] == 1 and a["unverified_keys"] == 1
    assert client.get(f"{P}/availability", params={"include_unverified_keys": True}).json()["total"] == 2


def _folder(client, name, level=None):
    body = {"name": name, **({"jlpt_level": level} if level else {})}
    r = client.post("/api/v1/media/folders", json=body)
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _bank(client, folder, n=4):
    for cat in ("kanji", "vocabulary", "grammar", "reading"):
        _make(client, n, cat, folder_id=folder)


def _rewind(db, sid, seconds):
    """Mundurkan last_tick agar tick berikutnya menghitung waktu berjalan."""
    s = db.get(ExamSession, sid)
    t = dict(s.config["timer"])
    t["last_tick"] = (datetime.fromisoformat(t["last_tick"]) - timedelta(seconds=seconds)).isoformat()
    s.config = {**s.config, "timer": t}
    db.commit()


def test_mock_level_scope_sections_and_estimate(client, db):
    register(client)
    n1, n2 = _folder(client, "N1 2023", 1), _folder(client, "N2 2022", 2)
    _bank(client, n1)
    _bank(client, n2, 2)
    _make(client, 3, "grammar")  # tanpa folder/level: tidak ikut kecuali diminta
    a = client.post(f"{P}/mock/availability", json={"level": 1}).json()
    assert a["total"] == 16 and a["unleveled"] == 3 and a["blueprint"]["pass_total"] == 100
    assert [f["name"] for f in a["folders"]] == ["N1 2023"]
    assert [x["official_minutes"] for x in a["blueprint"]["timed_sections"]] == [110, 55]
    assert client.post(f"{P}/mock/availability", json={"level": 1, "include_unleveled": True}).json()["total"] == 19
    n3 = client.post(f"{P}/mock/availability", json={"level": 3}).json()["blueprint"]
    assert [x["official_minutes"] for x in n3["timed_sections"]] == [30, 70, 40]
    assert client.post(f"{P}/mock/availability", json={"level": 5}).json()["blueprint"]["scoring_sections"][0]["min"] == 38

    r = client.post(f"{P}/mock", json={"level": 1, "source": "bank", "folder_ids": [n1]})
    assert r.status_code == 201, r.text
    s = r.json()
    qids = {i["question_id"] for i in s["items"]}
    assert s["total_questions"] == 16 and s["config"]["level"] == 1
    assert {q.folder_id for q in db.scalars(select(Question).where(Question.id.in_(qids)))} == {uuid.UUID(n1)}
    assert s["timer"]["current"] == 0 and len(s["timer"]["sections"]) == 1  # 聴解 tidak ada soalnya
    # waktu resmi 110 menit, diskalakan karena soal 16 dari target 66
    assert s["timer"]["sections"][0]["limit_s"] == round(110 * 16 / 66) * 60
    items = s["items"]
    for it in items[:8]:
        client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 1)})
    # jawaban bisa diganti dan tersimpan (autosave per perubahan)
    client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": items[0]["question_id"], "option_id": _opt(items[0], 2)})
    again = client.get(f"{P}/sessions/{s['id']}").json()
    assert again["answered"] == 8 and again["items"][0]["answer"]["is_correct"] is None  # kunci belum dibuka
    s = client.post(f"{P}/sessions/{s['id']}/submit").json()
    est = s["estimated_result"]
    assert est["version"] == 2 and est["verdict"] in ("fail", "undetermined") and "BUKAN skor resmi" in est["disclaimer"]
    by_key = {x["key"]: x for x in est["sections"]}
    assert by_key["listening"]["tested"] is False and by_key["language"]["max"] == 60
    assert est["all_sections_tested"] is False and est["weakest_category"]
    assert est["recommendations"]


def test_mock_section_timer_pause_resume_and_lock(client, db):
    register(client)
    f = _folder(client, "N3 set", 3)
    _bank(client, f, 3)
    s = client.post(f"{P}/mock", json={"level": 3, "folder_ids": [f], "time_mode": "custom", "custom_minutes": 20}).json()
    sid = s["id"]
    t = s["timer"]
    assert [x["key"] for x in t["sections"]] == ["vocab", "grammar_reading"]
    assert sum(x["limit_s"] for x in t["sections"]) == pytest.approx(1200, abs=2)
    assert client.post(f"{P}/sessions/{sid}/tick", json={"resume": True}).status_code == 200
    _rewind(db, sid, 10)
    t = client.post(f"{P}/sessions/{sid}/tick", json={}).json()
    assert 9 <= t["sections"][0]["used_s"] <= 12
    # keluar lama: hanya maksimal 30 detik yang terhitung
    _rewind(db, sid, 3600)
    t = client.post(f"{P}/sessions/{sid}/tick", json={}).json()
    assert t["sections"][0]["used_s"] <= 43 and t["status"] == "in_progress"
    # resume tidak menghitung waktu selama pergi
    _rewind(db, sid, 3600)
    used = client.post(f"{P}/sessions/{sid}/tick", json={"resume": True}).json()["sections"][0]["used_s"]
    assert used <= 43
    items = client.get(f"{P}/sessions/{sid}").json()["items"]
    later = next(i for i in items if i["section"] == "grammar_reading")
    r = client.post(f"{P}/sessions/{sid}/answers", json={"question_id": later["question_id"], "option_id": _opt(later, 1)})
    assert r.status_code == 409 and r.json()["error"]["code"] == "section_locked"
    s = client.post(f"{P}/sessions/{sid}/next-section").json()
    assert s["timer"]["current"] == 1 and s["timer"]["sections"][0]["status"] == "done"
    assert client.post(f"{P}/sessions/{sid}/answers",
                       json={"question_id": later["question_id"], "option_id": _opt(later, 1)}).status_code == 200
    # bagian terakhir habis waktunya: ujian dikumpulkan otomatis
    st = db.get(ExamSession, uuid.UUID(sid))
    tm = dict(st.config["timer"])
    secs = [dict(x) for x in tm["sections"]]
    secs[1]["used_s"] = secs[1]["limit_s"] - 1
    tm["sections"] = secs
    st.config = {**st.config, "timer": tm}
    db.commit()
    _rewind(db, sid, 5)
    t = client.post(f"{P}/sessions/{sid}/tick", json={}).json()
    assert t["status"] == "expired"
    s = client.get(f"{P}/sessions/{sid}").json()
    assert s["estimated_result"]["level"] == 3 and s["items"][0]["revealed"] is True


def test_mock_analysis_uses_ai_after_submit(client, mock_ai):
    register(client)
    f = _folder(client, "N2", 2)
    _bank(client, f, 3)
    s = client.post(f"{P}/mock", json={"level": 2, "folder_ids": [f]}).json()
    assert client.post(f"{P}/sessions/{s['id']}/analysis").status_code == 409  # belum selesai
    client.post(f"{P}/sessions/{s['id']}/submit")
    r = client.post(f"{P}/sessions/{s['id']}/analysis")
    assert r.status_code == 200, r.text
    ai = r.json()["estimated_result"]["ai"]
    assert ai["summary"] and ai["recommendations"] and ai["model"] == "mock-1"
    assert r.json()["estimated_result"]["verdict"]  # skor dan status tidak diubah AI
    assert r.json()["analysis"] == ai


def test_jft_result_has_time_per_question_and_analysis_without_official_score(client, db, mock_ai):
    from app.ai.mock_analysis import jft_prompt
    from app.models import ExamSession
    register(client)
    _make(client, 2, "grammar")
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 2, "filters": {"categories": ["grammar"]}}).json()
    row = db.get(ExamSession, uuid.UUID(s["id"]))
    row.config = {**row.config, "source": "jft"}  # sama seperti sesi dari /learning-materials/session
    db.commit()
    q = s["items"][0]
    r = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": q["question_id"], "option_id": _opt(q, 1), "time_spent_ms": 4000}).json()
    assert r["items"][0]["answer"]["time_spent_ms"] is None  # baru terbuka setelah selesai
    assert client.post(f"{P}/sessions/{s['id']}/analysis").status_code == 409
    done = client.post(f"{P}/sessions/{s['id']}/submit").json()
    assert done["items"][0]["answer"]["time_spent_ms"] == 4000 and done["analysis"] is None
    r = client.post(f"{P}/sessions/{s['id']}/analysis", json={"lang": "en"})
    assert r.status_code == 200 and r.json()["analysis"]["summary"] and r.json()["estimated_result"] is None
    text = jft_prompt([{"name": "会話と表現", "correct": 1, "total": 2, "seconds": 4}], [], [], "English")
    assert "<language>English</language>" in text and "会話と表現: benar 1/2, waktu menjawab 4 detik" in text


def test_analysis_is_only_for_simulations(client, mock_ai):
    register(client)
    _make(client, 1)
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 1}).json()
    client.post(f"{P}/sessions/{s['id']}/submit")
    assert client.post(f"{P}/sessions/{s['id']}/analysis").status_code == 409


def test_mock_needs_enough_questions_and_document_source(client):
    register(client)
    f = _folder(client, "N1", 1)
    _make(client, 3, folder_id=f)
    r = client.post(f"{P}/mock", json={"level": 1})
    assert r.status_code == 422 and r.json()["error"]["code"] == "not_enough_questions"
    r = client.post(f"{P}/mock", json={"level": 1, "source": "document"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "document_required"


def test_session_isolation(client):
    register(client)
    _make(client, 1)
    s = client.post(f"{P}/sessions", json={"mode": "random", "count": 1}).json()
    client.cookies.clear()
    register(client, email="b@example.com")
    assert client.get(f"{P}/sessions/{s['id']}").status_code == 404
    assert client.get(f"{P}/sessions").json() == []


def test_practice_level_filter_count_and_recommend(client):
    register(client)
    n1 = _folder(client, "N1 bank", level=1)
    n3 = _folder(client, "N3 bank", level=3)
    _make(client, 3, "grammar", folder_id=n1)
    _make(client, 2, "kanji", folder_id=n3)
    loose = _make(client, 2, "vocabulary")  # tanpa folder: tidak punya level
    a = client.get(f"{P}/availability").json()
    assert a["by_level"] == {"1": 3, "3": 2} and a["unleveled"] == 2 and a["total"] == 7

    def count(**kw):
        body = {"mode": kw.pop("mode", "learning"), "count": 10, "filters": kw}
        r = client.post(f"{P}/count", json=body)
        assert r.status_code == 200, r.text
        return r.json()["matching"]

    assert count() == 7 and count(level=1) == 3 and count(level=3) == 2 and count(level=2) == 0
    assert count(level=1, categories=["kanji"]) == 0 and count(difficulty=[3]) == 7 and count(mode="review") == 0

    r = client.post(f"{P}/sessions", json={"mode": "random", "count": 10, "filters": {"level": 1}})
    assert r.status_code == 201 and r.json()["total_questions"] == 3
    assert client.post(f"{P}/sessions", json={"mode": "random", "filters": {"level": 2}}).status_code == 422

    # Jawab salah satu soal tanpa level, lalu rekomendasi harus menaruhnya paling depan
    s = client.post(f"{P}/sessions", json={"mode": "learning", "count": 10, "filters": {"categories": ["vocabulary"]}}).json()
    item = next(i for i in s["items"] if i["question_id"] == loose[0])
    r = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": loose[0], "option_id": _opt(item, 4)})
    assert r.status_code == 200, r.text
    rec = client.post(f"{P}/sessions", json={"mode": "random", "count": 1, "recommend": True}).json()
    assert rec["items"][0]["question_id"] == loose[0] and "rekomendasi" in rec["title"]


def test_level_follows_material_and_collection(client, db):
    """Level soal sama dengan Learning Materials: materi, lalu koleksi, lalu folder (bug: Grammar N1 tertulis 0 soal)."""
    from app.models import Document, LearningMaterial
    from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion as Link

    register(client)
    ids = _make(client, 12, "grammar")
    count = lambda lv: client.post(f"{P}/count", json={  # noqa: E731
        "mode": "exam", "count": 1, "filters": {"categories": ["grammar"], "level": lv}}).json()["matching"]
    assert count(1) == 0
    rec = db.scalar(select(QuestionBankRecord).join(Link, Link.record_id == QuestionBankRecord.id).where(
        Link.question_id == uuid.UUID(ids[0])))
    rec.jlpt_level = 1
    db.commit()
    assert count(1) == 12
    mock = client.post(f"{P}/mock/availability", json={"level": 1}).json()
    assert mock["by_category"] == {"grammar": 12} and mock["unleveled"] == 0

    q = db.get(Question, uuid.UUID(ids[0]))
    doc = Document(owner_id=q.owner_id, original_filename="n4.pdf", storage_key="t/n4.pdf", mime_type="application/pdf",
                   size_bytes=1, sha256="0" * 64)
    db.add(doc)
    db.flush()
    db.add(LearningMaterial(owner_id=q.owner_id, source_kind="document", document_id=doc.id, jlpt_level=4))
    q.source_document_id = doc.id
    db.commit()
    assert (count(1), count(4)) == (11, 1)
    levels = client.get(f"{P}/availability").json()["by_level"]
    assert levels == {"1": 11, "4": 1}


def test_class_history_scoped_by_category_level_and_user(client):
    register(client)
    _make(client, 2)
    _make(client, 1, category="kanji")
    with SessionLocal() as x:
        folder = MediaFolder(owner_id=x.scalars(select(User.id)).first(), name="N1", jlpt_level=1)
        x.add(folder)
        x.flush()
        x.execute(update(Question).values(folder_id=folder.id))
        x.commit()
    H = f"{P}/class-history"
    assert client.get(H, params={"category": "grammar"}).json() == {"items": [], "average_pct": None}
    s = client.post(f"{P}/sessions", json={"mode": "learning", "count": 5, "filters": {"categories": ["grammar"]}}).json()
    # sesi yang hanya dibuka belum masuk riwayat
    assert client.get(H, params={"category": "grammar"}).json()["items"] == []
    for i, it in enumerate(s["items"]):
        client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 1 + i)})
        out = client.get(H, params={"category": "grammar", "level": 1}).json()
        assert len(out["items"]) == 1 and out["items"][0]["answered"] == i + 1
        # nilai baru ada setelah semua soal selesai
        assert out["average_pct"] == (None if i == 0 else 50) == out["items"][0]["score_pct"]
    assert client.get(H, params={"category": "grammar", "level": 2}).json()["items"] == []
    assert client.get(H, params={"category": "kanji"}).json()["items"] == []
    assert client.get(H, params={"category": "salah"}).status_code == 422
    client.cookies.clear()
    register(client, email="lain@example.com")
    assert client.get(H, params={"category": "grammar"}).json()["items"] == []


def test_mock_blueprints_cover_every_level(client):
    register(client)
    r = client.get(f"{P}/mock/blueprints").json()
    assert r["version"]
    assert {b["level"]: [x["official_minutes"] for x in b["timed_sections"]] for b in r["levels"]} == {
        1: [110, 55], 2: [105, 50], 3: [30, 70, 40], 4: [25, 55, 35], 5: [20, 40, 30]}
    # Jumlah soal per level mengikuti format JLPT (docs/120)
    assert {b["level"]: sum(b["target"].values()) for b in r["levels"]} == {1: 96, 2: 101, 3: 101, 4: 85, 5: 67}


def test_retry_exact_questions_marks_them_recovered(client):
    """Kuis ulang hanya berisi soal yang diminta, dan lembar jawaban menandai soal yang kemudian dijawab benar."""
    register(client)
    _bank(client, _folder(client, "N2 ulang", 2), 3)
    s = client.post(f"{P}/mock", json={"level": 2}).json()
    for it in s["items"]:
        client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": it["question_id"], "option_id": _opt(it, 2)})
    done = client.post(f"{P}/sessions/{s['id']}/submit").json()
    wrong = [i for i in done["items"] if not i["answer"]["is_correct"]]
    assert wrong and not any(i["recovered"] for i in done["items"])
    target = wrong[0]
    ask = {"mode": "exam", "count": 5, "filters": {"question_ids": [target["question_id"]]}}
    exam = client.post(f"{P}/sessions", json=ask).json()
    assert [i["question_id"] for i in exam["items"]] == [target["question_id"]]
    client.post(f"{P}/sessions/{exam['id']}/answers", json={"question_id": target["question_id"], "option_id": target["answer"]["correct_option_id"]})
    sheet = lambda: {i["question_id"] for i in client.get(f"{P}/sessions/{s['id']}").json()["items"] if i["recovered"]}  # noqa: E731
    assert sheet() == set()  # ujian ulang masih berjalan: hasilnya belum boleh terlihat
    client.post(f"{P}/sessions/{exam['id']}/submit")
    assert sheet() == {target["question_id"]}


def test_grammar_pattern_is_sent_only_after_the_answer_is_open(client, db):
    """Nama pola membocorkan jawaban soal grammar, jadi baru dikirim setelah sesinya selesai (docs/125)."""
    from app.models import GrammarPattern
    from app.models.content import ContentOrigin, question_grammar
    register(client)
    _make(client, 1, "grammar")
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 1, "filters": {"categories": ["grammar"]}}).json()
    qid = s["items"][0]["question_id"]
    g = GrammarPattern(pattern="～おかげで", reading="おかげで", meaning_id="berkat", formation="普通形+おかげで", jlpt_level=3,
                       origin=ContentOrigin.USER)
    db.add(g)
    db.flush()
    db.execute(question_grammar.insert().values(question_id=uuid.UUID(qid), grammar_id=g.id))
    db.commit()
    item = client.get(f"{P}/sessions/{s['id']}").json()["items"][0]
    assert item["grammar_id"] is None and item["grammar_ja"] is None
    item = client.post(f"{P}/sessions/{s['id']}/submit").json()["items"][0]
    assert (item["grammar_id"], item["grammar_ja"], item["grammar_meaning"]) == (str(g.id), "～おかげで", {"id": "berkat"})


def test_short_reason_comes_from_saved_notes_after_the_answer_is_open(client, db):
    """Alasan singkat hanya dari penjelasan yang tersimpan, tidak dikirim sebelum dijawab, dan catatan yang usang dilewati (docs/125)."""
    from app.models import QuestionExplanation
    from app.models.enums import ContentOrigin, ExplanationKind
    register(client)
    _make(client, 1, "grammar")
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 1, "filters": {"categories": ["grammar"]}}).json()
    q = s["items"][0]
    notes = QuestionExplanation(question_id=uuid.UUID(q["question_id"]), kind=ExplanationKind.DISTRACTORS, origin=ContentOrigin.AI_GENERATED,
                                content={"options": [{"position": n, "note_id": f"catatan {n}"} for n in (1, 2, 3, 4)]})
    db.add_all([notes, QuestionExplanation(question_id=notes.question_id, kind=ExplanationKind.EXAM_STRATEGY, origin=ContentOrigin.AI_GENERATED,
                                           content={"text": "strategi", "key_points": ["poin satu", "poin dua"]})])
    db.commit()
    client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": q["question_id"], "option_id": _opt(q, 2)})
    hidden = client.get(f"{P}/sessions/{s['id']}").json()["items"][0]
    assert (hidden["why_key"], hidden["why_mine"], hidden["why_points"]) == (None, None, [])
    shown = client.post(f"{P}/sessions/{s['id']}/submit").json()["items"][0]
    assert (shown["why_key"], shown["why_mine"], shown["why_points"]) == ("catatan 1", "catatan 2", ["poin satu", "poin dua"])
    notes.content = {**notes.content, "stale": True}
    db.commit()
    assert client.get(f"{P}/sessions/{s['id']}").json()["items"][0]["why_key"] is None


def test_mock_participants_counts_others_without_identity(client, db):
    register(client, email="a@example.com", name="Peserta A")
    _bank(client, _folder(client, "N2 a", 2), 3)
    a = client.post(f"{P}/mock", json={"level": 2}).json()
    assert a["config"]["audio_replay"] == "once" and a["config"]["blueprint_version"]
    client.post(f"{P}/sessions/{a['id']}/tick", json={"resume": True})
    register(client, email="b@example.com", name="Peserta B")
    _bank(client, _folder(client, "N2 b", 2), 3)
    b = client.post(f"{P}/mock", json={"level": 2, "audio_replay": "free"}).json()
    assert b["config"]["audio_replay"] == "free"
    client.post(f"{P}/sessions/{b['id']}/tick", json={"resume": True})
    url = f"{P}/sessions/{b['id']}/participants"
    assert client.get(url).json() == {"display_name": "Peserta B", "others_active": 1}
    assert client.get(f"{P}/sessions/{a['id']}/participants").status_code == 404
    _rewind(db, a["id"], 120)  # peserta A sudah pergi
    assert client.get(url).json()["others_active"] == 0


def test_question_report_reaches_admin(client):
    register(client)
    _bank(client, _folder(client, "N2", 2), 3)
    s = client.post(f"{P}/mock", json={"level": 2}).json()
    qid = s["items"][0]["question_id"]
    url = f"{P}/sessions/{s['id']}/report"
    assert client.post(url, json={"question_id": str(uuid.uuid4()), "reason": "text"}).status_code == 404
    assert client.post(url, json={"question_id": qid, "reason": "text"}).status_code == 204
    assert client.post(url, json={"question_id": qid, "reason": "answer", "note": " kunci salah "}).status_code == 204
    reports = "/api/v1/question-bank/reports"
    assert client.get(reports).status_code == 403
    promote("user@example.com")
    [r] = client.get(reports).json()
    assert (r["question_id"], r["reason"], r["note"]) == (qid, "answer", "kunci salah")
    assert client.post(f"{reports}/{r['id']}/resolve").status_code == 204
    assert client.get(reports).json() == []
