"""Student Portal: Student ID terpisah dari login akun, dan gerbang fitur belajar."""
import pytest

from app.core.config import get_settings
from tests.conftest import register, register_admin

API = "/api/v1/student-portal"


@pytest.fixture
def gate_on():
    s = get_settings()
    old = s.student_portal_gate
    s.student_portal_gate = True
    yield
    s.student_portal_gate = old


def _enroll(client, password="Portal123", level="N3", name="  Siti   Aminah "):
    return client.post(f"{API}/enroll", json={"full_name": name, "target_level": level, "password": password})


def test_account_login_alone_does_not_unlock_learning(client, gate_on):
    register(client)
    me = client.get(f"{API}/me").json()
    assert me == {"enrolled": False, "signed_in": False, "access": False, "student": None}
    r = client.get("/api/v1/learning-materials/catalog?level=1")
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "student_login_required"


def test_enroll_gives_student_id_and_unlocks(client, gate_on):
    register(client)
    r = _enroll(client)
    assert r.status_code == 201
    body = r.json()
    assert body["student_id"].startswith("MNB-") and body["student_id"].endswith("-00001")
    assert body["full_name"] == "Siti Aminah"
    me = client.get(f"{API}/me").json()
    assert me["enrolled"] and me["signed_in"] and me["access"]
    assert client.get("/api/v1/learning-materials/catalog?level=1").status_code == 200
    # Satu akun hanya satu Student ID
    assert _enroll(client).status_code == 409


def test_enroll_validation_and_auth(client):
    assert _enroll(client).status_code == 401  # harus login akun dulu
    register(client)
    assert _enroll(client, password="short1").status_code == 422
    assert _enroll(client, password="onlyletters").status_code == 422
    assert _enroll(client, level="N6").status_code == 422


def test_portal_logout_locks_again_and_portal_login_restores(client, gate_on):
    register(client)
    sid = _enroll(client).json()["student_id"]
    assert client.post(f"{API}/logout").status_code == 204
    assert client.get(f"{API}/me").json()["signed_in"] is False
    assert client.get("/api/v1/grammar").status_code == 403
    # Password akun tidak berlaku untuk portal
    assert client.post(f"{API}/login", json={"student_id": sid, "password": "Password123"}).status_code == 401
    r = client.post(f"{API}/login", json={"student_id": sid.lower(), "password": "Portal123"})
    assert r.status_code == 200
    assert client.get(f"{API}/me").json()["signed_in"] is True


def test_portal_login_without_account_session_opens_both(client, gate_on):
    register(client)
    sid = _enroll(client).json()["student_id"]
    client.post("/api/v1/auth/logout")
    assert client.get(f"{API}/me").status_code == 401
    r = client.post(f"{API}/login", json={"student_id": sid, "password": "Portal123", "remember": False})
    assert r.status_code == 200
    assert client.get("/api/v1/users/me").status_code == 200
    assert client.get(f"{API}/me").json()["access"] is True


def test_account_logout_also_ends_portal_session(client, gate_on):
    register(client)
    _enroll(client)
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert client.get(f"{API}/me").json()["signed_in"] is False


def test_student_cookie_of_other_user_is_rejected(client, gate_on):
    register(client, email="a@example.com")
    _enroll(client)
    token = client.cookies.get("manabi_student")
    client.post("/api/v1/auth/logout")
    register(client, email="b@example.com")
    client.cookies.set("manabi_student", token)
    me = client.get(f"{API}/me").json()
    assert me["signed_in"] is False and me["access"] is False


def test_admin_bypasses_gate(client, gate_on):
    register_admin(client)
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert client.get("/api/v1/learning-materials/catalog?level=1").status_code == 200
    assert client.get(f"{API}/me").json()["access"] is True


def test_unknown_student_id(client):
    r = client.post(f"{API}/login", json={"student_id": "MNB-26-99999", "password": "Portal123"})
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "invalid_student_credentials"
