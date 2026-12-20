"""JLPT Hub (/course/jlpt): ringkasan jujur dari data nyata, countdown dari jadwal admin/tanggal learner."""
from datetime import date, timedelta

from sqlalchemy import select

from app.models import ExamSession, Question, QuestionOption, User, UserAnswer
from app.models.enums import (
    AnswerOrigin, Category, ExamKind, ExamStatus, PracticeMode, SourceType, VerificationStatus,
)
from app.schemas.jlpt import ExamSessionOut
from app.services.jlpt_hub_service import countdown
from tests.conftest import register, register_admin


def _q(db, category):
    q = Question(category=category, stem_ja="テスト", difficulty=3, source_type=SourceType.MANUAL,
                 answer_origin=AnswerOrigin.USER_VERIFIED, verification_status=VerificationStatus.VERIFIED)
    q.options = [QuestionOption(position=i, text_ja=f"o{i}", is_correct=(i == 1)) for i in range(1, 5)]
    db.add(q)
    db.flush()
    return q


def test_new_user_gets_honest_empty_state(client):
    register(client)
    d = client.get("/api/v1/jlpt/overview").json()
    assert d["level"] == 5 and d["target_level"] is None
    assert d["countdown"]["status"] == "unconfirmed"
    assert d["countdown"]["days_left"] is None
    assert d["readiness"] == {"pct": None, "answered": 0, "min_answers": 30, "status": "insufficient_data"}
    assert d["history"] == [] and d["last_activity"] is None
    assert [c["level"] for c in d["levels"]] == [5, 4, 3, 2, 1]
    assert all(c["accuracy_pct"] is None for c in d["competency"])
    assert {m["key"] for m in d["modules"]} == {"vocabulary", "kanji", "grammar", "reading", "choukai", "mock"}


def test_target_level_and_date_are_user_settings(client):
    register(client)
    exam = (date.today() + timedelta(days=40)).isoformat()
    r = client.patch("/api/v1/users/me/settings", json={"target_jlpt_level": 2, "target_exam_date": exam})
    assert r.status_code == 200 and r.json()["target_jlpt_level"] == 2
    assert client.patch("/api/v1/users/me/settings", json={"target_jlpt_level": 7}).status_code == 422
    d = client.get("/api/v1/jlpt/overview").json()
    assert d["level"] == 2 and d["target_source"] == "settings"
    assert d["countdown"]["status"] == "upcoming" and d["countdown"]["source"] == "user"
    assert d["countdown"]["days_left"] in (39, 40, 41)  # zona waktu learner vs UTC runner


def test_exam_sessions_admin_only_and_need_source(client):
    register(client, email="learner@example.com")
    body = {"exam_date": (date.today() + timedelta(days=10)).isoformat(), "label": "JLPT Uji", "levels": [2, 1],
            "source_url": "https://www.jlpt.jp/e/"}
    assert client.post("/api/v1/jlpt/exam-sessions", json=body).status_code == 403
    client.cookies.clear()
    register_admin(client, email="admin@example.com")
    client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "Password123"})
    assert client.post("/api/v1/jlpt/exam-sessions", json={**body, "source_url": ""}).status_code == 422
    r = client.post("/api/v1/jlpt/exam-sessions", json=body)
    assert r.status_code == 201, r.text
    sid = r.json()["id"]
    d = client.get("/api/v1/jlpt/overview?level=2").json()
    assert d["countdown"]["source"] == "session" and d["countdown"]["label"] == "JLPT Uji"
    assert d["countdown"]["milestone"] == 14
    assert client.delete(f"/api/v1/jlpt/exam-sessions/{sid}").status_code == 204
    assert client.get("/api/v1/jlpt/exam-sessions").json() == []


def test_countdown_states():
    today = date(2027, 6, 4)
    s = ExamSessionOut(id="00000000-0000-0000-0000-000000000001", exam_date=date(2027, 7, 4), label="JLPT Juli 2027",
                       levels=[1, 2, 3, 4, 5], source_url="https://www.jlpt.jp/", note=None)
    c = countdown(None, 2, [s], today)
    assert (c.status, c.days_left, c.milestone) == ("upcoming", 30, 30)
    assert countdown(None, 2, [s], date(2027, 7, 3)).milestone == 1
    assert countdown(None, 2, [s], date(2027, 7, 4)).status == "today"
    past = countdown(date(2027, 1, 1), 2, [s], today)
    assert past.status == "past" and past.next_session.label == "JLPT Juli 2027"
    assert countdown(None, 2, [], today).status == "unconfirmed"
    assert countdown(None, 2, [s.model_copy(update={"levels": [1]})], today).status == "unconfirmed"


def test_competency_history_and_readiness_from_real_answers(client, db):
    register(client)
    user = db.scalar(select(User))
    s = ExamSession(user_id=user.id, kind=ExamKind.PRACTICE, mode=PracticeMode.LEARNING, status=ExamStatus.SUBMITTED,
                    config={"title": "Learning Materials N2: grammar", "filters": {"level": 2}}, total_questions=40,
                    correct_count=30)
    db.add(s)
    db.flush()
    for i in range(40):
        cat = Category.GRAMMAR if i < 20 else Category.READING
        q = _q(db, cat)
        ok = i < 18 or (20 <= i < 32)   # grammar 18/20 = 90%, reading 12/20 = 60%
        db.add(UserAnswer(user_id=user.id, question_id=q.id, exam_session_id=s.id, is_correct=ok,
                          mode=PracticeMode.LEARNING))
    db.commit()
    d = client.get("/api/v1/jlpt/overview?level=2").json()
    comp = {c["key"]: c for c in d["competency"]}
    assert comp["grammar"]["accuracy_pct"] == 90.0 and comp["reading"]["accuracy_pct"] == 60.0
    assert comp["listening"]["answered"] == 0
    assert d["readiness"]["status"] == "ok" and d["readiness"]["pct"] == 75.0
    assert d["recommendation"]["weakest"] == ["reading"]
    assert d["last_activity"]["level"] == 2 and d["history"][0]["score_pct"] == 75.0
    # Level lain tidak tercampur
    other = client.get("/api/v1/jlpt/overview?level=3").json()
    assert other["readiness"]["answered"] == 0
