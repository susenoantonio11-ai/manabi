"""Hapus akun sendiri dari aplikasi (docs/144): hanya dengan kata sandi, dan datanya ikut hilang."""
from sqlalchemy import func, select

from app.models import RefreshToken, StudentAccount, User, UserSettings
from tests.conftest import promote, register

ME = "/api/v1/users/me"


def drop(client, password):
    return client.request("DELETE", ME, json={"password": password})


def count(db, model):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(model))


def test_delete_needs_the_right_password(client, db):
    register(client)
    r = drop(client, "WrongPass123")
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "wrong_password"
    assert count(db, User) == 1
    client.cookies.clear()
    assert drop(client, "Password123").status_code == 401


def test_delete_removes_account_data_and_session(client, db):
    register(client)
    note = {"course": "intro", "lesson_key": "intro:h-a", "title": "あ", "href": "/course/introduce-to-japanese/class", "page": {}}
    assert client.put("/api/v1/study/notes", json=note).status_code == 200
    old = dict(client.cookies)
    assert drop(client, "Password123").status_code == 204
    assert [count(db, m) for m in (User, UserSettings, RefreshToken)] == [0, 0, 0]
    client.cookies.update(old)
    assert client.get(ME).status_code == 401
    client.cookies.clear()
    assert client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"}).status_code == 401
    assert register(client).status_code == 201  # emailnya bebas dipakai lagi


def test_student_password_is_accepted(client, db):
    register(client)
    r = client.post("/api/v1/programs/enroll", json={
        "program": "jlpt", "level": "N5", "full_name": "Siti Aminah", "target_level": "N5", "password": "Siswa12345"})
    assert r.status_code == 201, r.text
    assert count(db, StudentAccount) == 1
    assert drop(client, "Siswa12345").status_code == 204
    assert [count(db, m) for m in (User, StudentAccount)] == [0, 0]


def test_official_account_is_refused(client, db):
    register(client)
    promote("user@example.com")
    r = drop(client, "Password123")
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "admin_account"
    assert count(db, User) == 1
