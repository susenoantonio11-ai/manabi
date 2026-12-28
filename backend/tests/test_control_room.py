"""Ruang kendali akun official (docs/172): hitungan jalur, siswa, sakelar, mode lihat sebagai siswa, dan akun sendiri."""
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.models import ClassNote, ExplainerVideo, LessonExplainer, QuizDraft, RefreshToken, StudyPresence, User
from app.models.enums import UserRole
from app.models.question_report import QuestionReport
from app.services import control_room, my_learning
from tests.conftest import register, register_admin
from tests.test_my_learning import _answers, _enroll
from tests.test_practice import _make

R, A = "/api/v1/admin/control-room", "/api/v1/auth"
PAGES = ["", "/switches", "/machine", "/students"]


def _board(client) -> dict:
    r = client.get(R)
    assert r.status_code == 200, r.text
    return {(line["key"], s["key"]): s for line in r.json()["lines"] for s in line["stations"]}


def _login(client, email="user@example.com", password="Password123", agent=None):
    return client.post(f"{A}/login", json={"email": email, "password": password}, headers={"user-agent": agent} if agent else {})


def test_only_the_official_account_may_open_it(client):
    assert all(client.get(R + p).status_code == 401 for p in PAGES)
    register(client)
    assert all(client.get(R + p).status_code == 403 for p in PAGES)


def test_empty_site_has_nothing_waiting(client):
    register_admin(client)
    b = _board(client)
    assert len(b) == 20 and all(s["count"] == 0 for s in b.values())
    assert {k for k, s in b.items() if s["waiting"]} == {
        ("materials", "todo"), ("materials", "review"), ("questions", "review"), ("questions", "reported"), ("videos", "review"),
        ("explanations", "approve"), ("students", "noprogram")}


def test_board_counts_real_queues(client, db):
    register_admin(client)
    admin = db.scalar(select(User))
    item = {"checked": False, "question_id": None}
    common = {"exam": "jlpt", "jlpt_level": 4, "category": "grammar", "kinds": ["fill_blank"], "topic": "", "source_text": "", "difficulty": 3, "created_by": admin.id}
    db.add_all([
        QuizDraft(title="Partikel", status="draft", wanted=3, items=[item, {**item, "checked": True}, {**item, "question_id": "x"}], **common),
        QuizDraft(title="Sedang ditulis", status="writing", wanted=10, items=[], **common),
        QuizDraft(title="Selesai", status="published", wanted=1, items=[{**item, "question_id": "x"}], **common),
        QuizDraft(title="Ditarik", status="withdrawn", wanted=1, items=[item], **common)])
    script = {"source": {"kind": "grammar"}, "source_hash": "x"}
    db.add_all([LessonExplainer(target_key=f"grammar:{uuid4()}", title="〜ておく", mode="quick", status="review", **script),
                LessonExplainer(target_key=f"grammar:{uuid4()}", title="〜たら", mode="quick", status="approved", **script),
                LessonExplainer(target_key=f"grammar:{uuid4()}", title="〜ば", mode="quick", status="rejected", **script)])
    video = {**script, "lang": "id", "filename": "a.mp4", "size_bytes": 1, "mime_type": "video/mp4", "storage_backend": "local"}
    db.add_all([ExplainerVideo(target_key=f"grammar:{uuid4()}", title=s, status=s, **video) for s in ("draft", "processing", "failed", "approved")])
    ids = _make(client, 2)
    db.add(QuestionReport(question_id=ids[0], user_id=admin.id, reason="key", note="Dua jawaban benar"))
    db.commit()
    b = _board(client)
    assert (b["questions", "review"]["count"], b["questions", "writing"]["count"], b["questions", "reported"]["count"]) == (2, 10, 1)
    row = b["questions", "review"]["items"][0]
    assert (row["title"], row["count"], row["total"], row["level"]) == ("Partikel", 2, 1, 4) and "quiz=" in row["href"]
    assert b["questions", "reported"]["items"][0]["note"] == "Dua jawaban benar"
    assert [b["videos", k]["count"] for k in ("script", "making", "review", "live")] == [1, 1, 2, 2]
    assert {i["state"] for i in b["videos", "review"]["items"]} == {"board", "failed"}


def test_students_match_their_attendance(client, db):
    register(client, email="siswa@example.com", name="Budi")
    _enroll(client)
    _answers(client, _make(client, 2))
    me = db.scalar(select(User).where(User.email == "siswa@example.com"))
    now = datetime.now(UTC)
    db.add_all([
        # Hari lain di bulan ini: enam menit dihitung hadir, dua menit tidak
        *(StudyPresence(user_id=me.id, activity="class", started_at=now - timedelta(days=d), last_at=now - timedelta(days=d) + timedelta(minutes=m)) for d, m in ((1, 6), (2, 2), (40, 9))),
        ClassNote(user_id=me.id, course="kanji", lesson_key="k", title="k", href="/kanji", page={})])
    db.commit()
    register(client, email="baru@example.com", name="Siti")
    register_admin(client, email="official@example.com")
    rows = {r["name"]: r for r in client.get(R + "/students").json()}
    assert set(rows) == {"Budi Santoso", "Siti"}      # akun official bukan siswa
    f = my_learning.load(db, me)
    assert rows["Budi Santoso"]["days"] == sum(d >= f.today.replace(day=1) for d in f.days) >= 1
    assert rows["Budi Santoso"]["student_id"] and rows["Budi Santoso"]["programs"] == [{"program": "kanji", "level": "N5"}] and not rows["Budi Santoso"]["idle"]
    assert rows["Siti"]["programs"] == [] and rows["Siti"]["last_at"] is None and not rows["Siti"]["idle"]
    b = _board(client)
    assert [b["students", k]["count"] for k in ("accounts", "noprogram", "learning", "passed")] == [2, 1, 1, 0]


def test_student_quiet_for_a_week_is_marked(client, db):
    register(client, name="Budi")
    _enroll(client)
    from app.models import Enrollment
    e = db.scalar(select(Enrollment))
    e.activated_at = datetime.now(UTC) - timedelta(days=8)
    db.commit()
    assert control_room.students(db)[0].idle
    e.expires_at = datetime.now(UTC) - timedelta(days=1)
    db.commit()
    assert control_room.students(db)[0].programs == []


def test_switches_and_machine(client):
    register_admin(client)
    s = client.get(R + "/switches").json()
    assert s == {"background": "warm", "levels": [], "public_book": False, "download": True, "subtitles": False, "tips": True, "voice": None}
    client.put("/api/v1/admin/site/landing-theme", json={"background": "white"})
    client.put("/api/v1/admin/site/exam-stock", json={"shown": ["n3", "n5"]})
    client.put("/api/v1/admin/curriculum/access", json={"access": "public"})
    client.put("/api/v1/admin/pattern-tips/auto", json={"on": False})
    s = client.get(R + "/switches").json()
    assert (s["background"], s["levels"], s["public_book"], s["tips"]) == ("white", ["n5", "n3"], True, False)
    m = client.get(R + "/machine").json()
    assert m["worker"] == "off" and m["calls"] == 0 and m["working"] == m["queued"] == 0 and not m["mail"]


# ------------------------------------------------------------------ lihat sebagai siswa

def test_view_as_student_only_lowers_rights(client, db, monkeypatch):
    register(client, email="siswa@example.com")
    assert client.post(f"{A}/view", json={"on": True}).status_code == 403
    client.cookies.set("manabi_view", "student")
    assert client.get("/api/v1/users/me").json()["viewing"] is False      # siswa tidak mendapat apa pun dari cookie ini
    client.cookies.clear()
    register_admin(client)
    monkeypatch.setattr(get_settings(), "student_portal_gate", True)
    assert client.post(f"{A}/view", json={"on": True}).status_code == 204
    me = client.get("/api/v1/users/me").json()
    assert me["role"] == "learner" and me["viewing"]
    assert client.get(R).status_code == 403 and client.put("/api/v1/admin/site/landing-theme", json={"background": "white"}).status_code == 403
    assert client.get("/api/v1/my-learning").status_code == 200 and client.get("/api/v1/student-portal/me").json()["access"]
    assert client.request("DELETE", "/api/v1/users/me", json={"password": "Password123"}).status_code == 403
    # Menyimpan pengaturan saat melihat sebagai siswa tidak mengubah peran di database
    assert client.patch("/api/v1/users/me/settings", json={"daily_question_target": 30}).status_code == 200
    assert client.patch(f"{A}/account", json={"display_name": "Nama Baru"}).status_code == 200
    db.expire_all()
    assert db.scalar(select(User.role).where(User.email == "user@example.com")) == UserRole.ADMIN
    assert client.post(f"{A}/view", json={"on": False}).status_code == 204
    assert client.get("/api/v1/users/me").json()["role"] == "admin" and client.get(R).status_code == 200


def test_logout_ends_the_student_view(client):
    register_admin(client)
    client.post(f"{A}/view", json={"on": True})
    client.post(f"{A}/logout")
    _login(client)
    assert client.get("/api/v1/users/me").json()["viewing"] is False


# ------------------------------------------------------------------ akun sendiri

def test_name_and_email(client):
    register(client, email="lain@example.com")
    register(client)
    assert client.patch(f"{A}/account", json={"display_name": "  Antonio  "}).json()["display_name"] == "Antonio"
    assert client.patch(f"{A}/account", json={"display_name": "   "}).status_code == 422
    new = {"email": "Baru@Example.com"}
    assert client.patch(f"{A}/account", json=new).status_code == 403
    assert client.patch(f"{A}/account", json={**new, "password": "salah"}).status_code == 403
    assert client.patch(f"{A}/account", json={"email": "LAIN@example.com", "password": "Password123"}).status_code == 409
    assert client.patch(f"{A}/account", json={**new, "password": "Password123"}).json()["email"] == "baru@example.com"
    assert _login(client, "baru@example.com").status_code == 200 and _login(client).status_code == 401


def test_password_change_signs_out_other_devices_only(client, db):
    from fastapi.testclient import TestClient
    register(client)
    with TestClient(client.app) as other:
        assert _login(other, agent="Mozilla/5.0 (iPhone)").status_code == 200
        bad = client.post(f"{A}/password", json={"current": "salah", "new": "SandiBaru2027"})
        assert bad.status_code == 403 and bad.json()["error"]["code"] == "wrong_password"
        assert client.post(f"{A}/password", json={"current": "Password123", "new": "pendek"}).status_code == 422
        assert client.post(f"{A}/password", json={"current": "Password123", "new": "SandiBaru2027"}).status_code == 204
        assert other.post(f"{A}/refresh").status_code == 401
        assert client.post(f"{A}/refresh").status_code == 200       # perangkat ini tetap masuk, juga setelah yang lain mencoba lagi
        assert _login(other).status_code == 401 and _login(other, password="SandiBaru2027").status_code == 200


def test_devices_can_be_signed_out_one_by_one(client, db):
    from fastapi.testclient import TestClient
    register(client)
    with TestClient(client.app) as phone, TestClient(client.app) as tablet:
        _login(phone, agent="telepon")
        _login(tablet, agent="tablet")
        rows = client.get(f"{A}/devices").json()
        assert [r["current"] for r in rows] == [True, False, False] and {r["user_agent"] for r in rows[1:]} == {"telepon", "tablet"}
        gone = next(r["id"] for r in rows if r["user_agent"] == "telepon")
        assert len(client.request("DELETE", f"{A}/devices", params={"only": gone}).json()) == 2
        assert phone.post(f"{A}/refresh").status_code == 401 and tablet.post(f"{A}/refresh").status_code == 200
        mine = rows[0]["id"]
        assert len(client.request("DELETE", f"{A}/devices", params={"only": mine}).json()) == 2       # perangkat ini hanya keluar lewat Keluar
        assert [r["current"] for r in client.request("DELETE", f"{A}/devices").json()] == [True]
    # Perangkat orang lain tidak bisa disentuh
    register(client, email="lain@example.com")
    owner = db.scalar(select(RefreshToken.id).where(RefreshToken.revoked_at.is_(None)).order_by(RefreshToken.created_at))
    client.request("DELETE", f"{A}/devices", params={"only": str(owner)})
    assert db.scalar(select(RefreshToken.id).where(RefreshToken.id == owner)) is not None


@pytest.mark.parametrize("path", ["devices", "account", "password"])
def test_account_needs_a_session(client, path):
    method = {"devices": "GET", "account": "PATCH", "password": "POST"}[path]
    body = {"account": {"display_name": "x"}, "password": {"current": "x", "new": "SandiBaru2027"}}.get(path)
    assert client.request(method, f"{A}/{path}", json=body).status_code == 401
