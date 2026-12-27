"""My Learning (docs/136): rapor, absensi, syarat lulus, sertifikat, dan tautan yang bisa dimatikan."""
import uuid
from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import delete, select, update

from app.models import Certificate, ClassNote, Enrollment, ExamSession, StudyPlan, StudyPlanItem, StudyPresence, User, UserAnswer
from app.models.enums import PlanItemKind
from app.services import my_learning as ml
from tests.conftest import register, register_admin
from tests.test_practice import P, _make, _opt

M = "/api/v1/my-learning"
TZ = ZoneInfo("Asia/Jakarta")
STUDENT = {"full_name": "Budi Santoso", "target_level": "N5", "password": "Portal123"}


def _enroll(client, program="kanji", level="N5", **kw):
    r = client.post("/api/v1/programs/enroll", json={"program": program, "level": level, **STUDENT, **kw})
    assert r.status_code == 201, r.text
    return r.json()["enrollment"]["id"]


def _answers(client, ids, right=True, mode="learning"):
    s = client.post(f"{P}/sessions", json={"mode": mode, "count": len(ids), "filters": {"question_ids": ids}}).json()
    for i in s["items"]:
        client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 1 if right else 2), "time_spent_ms": 60000})
    if mode == "exam":
        client.post(f"{P}/sessions/{s['id']}/submit")
    return s["id"]


def test_new_student_gets_honest_empty_report(client):
    register(client)
    _enroll(client)
    d = client.get(M).json()
    r = d["report"]
    assert r["student"]["name"] == "Budi Santoso" and r["since"] is None and r["attendance"]["total"] == 0
    assert all(s["now"] is None for s in r["subjects"]) and r["results"] == [] and d["share"]["code"] is None
    p = d["programs"][0]
    assert p["program"] == "kanji" and p["level"] == "N5" and not p["eligible"]
    assert {x["key"]: x["reason"] for x in p["requirements"]} == {
        "material": "no_material", "attendance": "no_plan", "grades": "few_answers", "tasks": "no_plan", "exam": "no_exam"}
    assert client.get(f"{M}/report?month=2025-01").status_code == 404 and client.get(f"{M}/report?month=x").status_code == 422


def test_report_counts_misses_and_running_exam(client, db):
    register(client)
    _enroll(client, "jlpt")
    ids = _make(client, 4, category="kanji")
    _answers(client, ids)
    _answers(client, ids[:1], right=False)               # pernah bisa, lalu salah
    new = _make(client, 2, category="grammar")
    _answers(client, new, right=False)                   # pertama kali salah
    _answers(client, new[:1])                            # dulu salah, sekarang bisa
    r = client.get(M).json()["report"]
    k = next(s for s in r["subjects"] if s["category"] == "kanji")
    assert k["answered"] == 5 and k["now"] == 80 and k["before"] is None
    assert {m["kind"]: m["count"] for m in r["misses"]} == {"forgot": 1, "blank": 0, "repeat": 0, "first": 2}
    assert next(m for m in r["misses"] if m["kind"] == "forgot")["mine"].endswith("-2")
    assert r["recovered_total"] == 1 and r["quizzes"]["total"] == 4 and r["simulations"]["total"] == 0
    # Ujian yang masih berjalan tidak membocorkan hasilnya
    s = client.post(f"{P}/sessions", json={"mode": "exam", "count": 2, "filters": {"question_ids": ids[:2]}}).json()
    client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": s["items"][0]["question_id"], "option_id": _opt(s["items"][0], 2)})
    assert next(x for x in client.get(M).json()["report"]["subjects"] if x["category"] == "kanji")["answered"] == 5
    client.post(f"{P}/sessions/{s['id']}/submit")
    after = client.get(M).json()["report"]
    assert next(m for m in after["misses"] if m["kind"] == "blank")["count"] == 1


def test_stays_merge_breaks_and_do_not_double_count():
    t = datetime(2026, 12, 1, 2, 0, tzinfo=UTC)  # 09.00 WIB

    def m(a, b, kind="practice"):
        return t + timedelta(minutes=a), t + timedelta(minutes=b), kind

    day = ml.stays([m(0, 10, "class"), m(5, 12), m(14, 20), m(40, 45), m(120, 130, "exam")], TZ)[date(2026, 12, 1)]
    assert len(day) == 2 and day[0].activities == ["class", "practice"]
    assert day[0].end - day[0].start == timedelta(minutes=45) and day[0].active == timedelta(minutes=25)
    assert day[1].active == timedelta(minutes=10)


def test_class_button_starts_then_continues(client, db):
    """Tombol halaman Grammar: hanya siswa yang programnya memuat grammar, "mulai" dulu lalu "lanjutkan"."""
    def entry():
        r = client.get(f"{M}/classes/grammar")
        return r.json() if r.status_code == 200 else r.status_code
    assert entry() == 401
    register(client)
    assert entry() == {"enrolled": False, "started": False}
    _enroll(client, "kanji")                              # program kanji tidak memuat grammar
    assert entry() == {"enrolled": False, "started": False}
    _enroll(client, "jlpt")
    client.post(f"{M}/presence", json={"activity": "class"})   # kelas lain
    assert entry() == {"enrolled": True, "started": False}
    for _ in range(2):
        assert client.post(f"{M}/presence", json={"activity": "class", "course": "grammar"}).status_code == 204
    assert entry() == {"enrolled": True, "started": True}
    assert client.post(f"{M}/presence", json={"activity": "class", "course": "x"}).status_code == 422
    client.post("/api/v1/student-portal/logout")           # belum masuk dengan ID Siswa, tombolnya tetap benar
    assert entry() == {"enrolled": True, "started": True}
    db.execute(update(Enrollment).values(expires_at=datetime.now(UTC) - timedelta(days=1)))
    db.commit()
    assert entry() == {"enrolled": False, "started": False}


def test_class_button_official(client):
    register_admin(client)
    assert client.get(f"{M}/classes/grammar").json() == {"enrolled": False, "started": False}


def test_presence_and_attendance(client, db):
    register(client)
    _enroll(client)
    for a in ("class", "class"):
        assert client.post(f"{M}/presence", json={"activity": a}).status_code == 204
    assert client.post(f"{M}/presence", json={"activity": "x"}).status_code == 422
    row = db.scalars(select(StudyPresence)).one()
    assert client.get(f"{M}/attendance").json()["present"] == 0  # baru sebentar
    now = datetime.now(TZ).replace(hour=9, minute=0, second=0, microsecond=0) - timedelta(days=2)
    row.started_at, row.last_at = now, now + timedelta(minutes=42)
    uid = db.scalar(select(User.id))
    plan = StudyPlan(user_id=uid, title="R", starts_on=now.date() - timedelta(days=1), weekly_schedule={})
    db.add(plan)
    db.flush()
    for d in (0, 1):
        db.add(StudyPlanItem(plan_id=plan.id, scheduled_for=now.date() - timedelta(days=d), kind=PlanItemKind.REVIEW, title="x", target_count=5))
    db.commit()
    a = client.get(f"{M}/attendance").json()
    assert (a["present"], a["planned"], a["attended"], a["minutes"]) == (1, 2, 1, 42)
    here, away = a["days"]
    assert here["status"] == "present" and here["visits"][0]["start"][11:16] == "09:00" and here["visits"][0]["end"][11:16] == "09:42"
    assert here["visits"][0]["activities"] == ["class"] and away["status"] == "absent" and away["visits"] == []
    assert client.get(f"{M}/students").status_code == 403
    sid = a["student"]["student_id"]
    assert client.get(f"{M}/students/{sid}/attendance").status_code == 403
    client.post("/api/v1/auth/logout")
    register_admin(client, "guru@example.com")
    assert client.get(f"{M}/students").json()[0]["student_id"] == sid
    assert client.get(f"{M}/students/{sid.lower()}/attendance").json()["minutes"] == 42


def test_share_can_be_turned_off(client, db):
    register(client)
    _enroll(client, "jlpt")
    _answers(client, _make(client, 2, category="kanji"), right=False)
    s = client.put(f"{M}/share", json={"on": True}).json()
    assert client.put(f"{M}/share", json={"on": True}).json()["code"] == s["code"] and "|M" in s["qr"]
    client.post("/api/v1/auth/logout")
    v = client.get(f"/api/v1/verify/reports/{s['code']}")
    assert v.status_code == 200 and v.json()["report"]["student"]["name"] == "Budi Santoso"
    assert all(m["stem"] is None for m in v.json()["report"]["misses"])
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert client.put(f"{M}/share", json={"on": False}).json()["code"] is None
    assert client.get(f"/api/v1/verify/reports/{s['code']}").status_code == 404


@pytest.fixture
def ready(client, db, monkeypatch):
    """Siswa kanji N5 yang memenuhi semua syarat."""
    register(client)
    eid = _enroll(client)
    db.execute(update(Enrollment).values(activated_at=datetime.now(UTC) - timedelta(days=30)))
    ids = _make(client, 20, category="kanji")
    monkeypatch.setattr(ml._Library, "question_levels", lambda self: {uuid.UUID(i): 5 for i in ids})
    monkeypatch.setattr(ml._Library, "levels", lambda self: {ml.K: {5: (80, 80), 4: (0, 170)}})
    sid = _answers(client, ids, mode="exam")
    s = db.get(ExamSession, uuid.UUID(sid))
    s.config = {**s.config, "level": 5}
    uid = db.scalar(select(User.id))
    plan = StudyPlan(user_id=uid, title="R", starts_on=date.today() - timedelta(days=3), weekly_schedule={})
    db.add(plan)
    db.flush()
    db.add(StudyPlanItem(plan_id=plan.id, scheduled_for=datetime.now(TZ).date(), kind=PlanItemKind.KANJI, title="x", target_count=5))
    db.add(ClassNote(user_id=uid, course="kanji", lesson_key="k1", title="行", href="/kanji/learn", page={}, finished_at=datetime.now(UTC)))
    db.commit()
    return eid


def test_certificate_is_issued_once_and_frozen(client, db, ready):
    p = client.get(M).json()["programs"][0]
    assert p["eligible"], p["requirements"]
    assert p["lessons"] == 1 and p["subjects"] == [{"category": "kanji", "lessons": 1, "answered": 20, "score": 100}]
    body = {"enrollment_id": ready, "name_kana": "Budi"}
    assert client.post(f"{M}/certificates", json=body).status_code == 422
    body |= {"name_kana": "ブディ　サントソ", "birth_date": "2000-02-03"}
    r = client.post(f"{M}/certificates", json=body)
    assert r.status_code == 201, r.text
    c = r.json()
    assert c["content"]["name_kana"] == "ブディ サントソ" and c["content"]["exam_pct"] == 100 and c["birth_date"] == "2000-02-03"
    assert c["number"].startswith("MNB-S-") and c["content"]["attendance_pct"] == 100
    assert client.post(f"{M}/certificates", json=body).json()["code"] == c["code"]
    db.execute(delete(UserAnswer))
    db.commit()
    p = client.get(M).json()["programs"][0]
    assert not p["eligible"] and p["certificate"]["content"]["exam_pct"] == 100
    client.post("/api/v1/auth/logout")
    v = client.get(f"/api/v1/verify/certificates/{c['code']}").json()
    assert v["number"] == c["number"] and v["birth_date"] is None
    assert client.get("/api/v1/verify/certificates/tidakada").status_code == 404


def test_certificate_refused_when_a_requirement_is_missing(client, db, ready, monkeypatch):
    monkeypatch.setattr(ml._Library, "levels", lambda self: {ml.K: {5: (999, 1000)}})
    r = client.post(f"{M}/certificates", json={"enrollment_id": ready, "name_kana": "ブディ"})
    assert r.status_code == 409 and db.scalar(select(Certificate.id)) is None
    register(client, "lain@example.com")
    assert client.post(f"{M}/certificates", json={"enrollment_id": ready, "name_kana": "ブディ"}).status_code == 404


@pytest.mark.parametrize("program", ["jlpt", "jft", "daily", "business", "kanji"])
def test_every_program_uses_the_same_report(client, program):
    """Tidak ada rapor khusus per program: enrollment apa pun langsung mengisi baris dan syaratnya sendiri."""
    register(client)
    _enroll(client, program, "N5" if program in ("jlpt", "kanji") else None)
    d = client.get(M).json()
    assert d["report"]["programs"][0]["program"] == program and len(d["programs"][0]["requirements"]) == 5
    assert d["programs"][0]["started_on"] == datetime.now(TZ).date().isoformat()
