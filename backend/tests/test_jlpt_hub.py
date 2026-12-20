"""JLPT Hub (/course/jlpt): ringkasan jujur dari data nyata, countdown hanya dari tanggal pilihan learner."""
from datetime import date, timedelta

from sqlalchemy import select

from app.models import ExamSession, Question, QuestionOption, User, UserAnswer
from app.models.enums import (
    AnswerOrigin, Category, ExamKind, ExamStatus, PracticeMode, SourceType, VerificationStatus,
)
from app.services.jlpt_hub_service import countdown
from tests.conftest import register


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
    assert d["countdown"]["status"] == "unset"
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
    assert d["countdown"]["status"] == "upcoming"
    assert d["countdown"]["days_left"] in (39, 40, 41)  # zona waktu learner vs UTC runner


def test_countdown_states():
    today = date(2027, 6, 4)
    c = countdown(date(2027, 7, 4), today)
    assert (c.status, c.days_left, c.milestone) == ("upcoming", 30, 30)
    assert countdown(date(2027, 7, 4), date(2027, 7, 3)).milestone == 1
    assert countdown(date(2027, 7, 4), date(2027, 6, 1)).milestone is None
    assert countdown(date(2027, 7, 4), date(2027, 7, 4)).status == "today"
    assert countdown(date(2027, 1, 1), today).status == "past"
    assert countdown(None, today).status == "unset"


def test_old_admin_schedule_endpoint_is_gone(client):
    register(client)
    assert client.get("/api/v1/jlpt/exam-sessions").status_code == 404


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
