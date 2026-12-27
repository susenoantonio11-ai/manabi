"""Student Portal: Student ID terpisah dari login akun, dan gerbang fitur belajar."""
import re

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


class _Flat:
    """Respons POST /programs/enroll diratakan: field student + email_to di tingkat atas (bentuk lama)."""

    def __init__(self, r):
        self.status_code, self._r = r.status_code, r

    def json(self):
        body = self._r.json()
        if self.status_code >= 400:
            return body
        return {**(body.get("student") or {}), "email_to": body.get("email_to"), "enrollment": body["enrollment"],
                "created": body["created"]}


def _enroll(client, password="Portal123", level="N3", name="  Siti   Aminah ", program="jlpt"):
    """Student ID sekarang hanya terbit lewat enrollment program (paket Program Selection 2026-12-21)."""
    return _Flat(client.post("/api/v1/programs/enroll", json={
        "program": program, "level": level if level in ("N5", "N4", "N3", "N2", "N1") else None,
        "full_name": name, "target_level": level, "password": password}))


def test_account_login_alone_does_not_unlock_learning(client, gate_on):
    register(client)
    me = client.get(f"{API}/me").json()
    assert me == {"enrolled": False, "signed_in": False, "has_active_enrollment": False, "access": False, "student": None}
    r = client.get("/api/v1/learning-materials/catalog?level=1")
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "student_login_required"


def test_enroll_gives_student_id_and_unlocks(client, gate_on):
    register(client)
    r = _enroll(client)
    assert r.status_code == 201
    body = r.json()
    # Nomor urut dari sequence Postgres (tidak di-reset antar tes), jadi cek formatnya saja
    assert re.fullmatch(r"MNB-\d{2}-\d{5}", body["student_id"])
    assert body["full_name"] == "Siti Aminah"
    me = client.get(f"{API}/me").json()
    assert me["enrolled"] and me["signed_in"] and me["access"]
    assert client.get("/api/v1/learning-materials/catalog?level=1").status_code == 200
    # Klik ganda/retry: enrollment yang sama dikembalikan, tidak ada Student ID atau enrollment ganda
    again = _enroll(client)
    assert again.status_code == 200 and again.json()["created"] is False and again.json()["student_id"] == body["student_id"]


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
    assert client.get("/api/v1/grammar/facets").status_code == 403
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


# ---------------------------------------------------------------- email Student ID

SMTP_BODY = {"host": "smtp.example.com", "port": 465, "security": "ssl", "username": "noreply@example.com",
             "password": "Rahasia-SMTP-99", "from_email": "noreply@example.com", "from_name": "MANABI"}


@pytest.fixture
def outbox(monkeypatch):
    from app.services import mailer
    sent = []
    monkeypatch.setattr(mailer, "send", lambda cfg, pw, to, subject, text, html=None, timeout=20.0:
                        sent.append({"cfg": cfg, "pw": pw, "to": to, "subject": subject, "text": text, "html": html}))
    return sent


def test_mail_settings_admin_only_and_password_never_returned(client, outbox):
    register(client, email="learner@example.com")
    assert client.put("/api/v1/admin/mail", json=SMTP_BODY).status_code == 403
    client.post("/api/v1/auth/logout")
    register_admin(client)
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert client.get("/api/v1/admin/mail").json()["configured"] is False
    r = client.put("/api/v1/admin/mail", json=SMTP_BODY)
    assert r.status_code == 200
    assert "Rahasia-SMTP-99" not in r.text
    body = r.json()
    assert body["configured"] and body["password_set"] and body["config"]["host"] == "smtp.example.com"
    # Simpan ulang tanpa password: password lama tetap dipakai
    r = client.put("/api/v1/admin/mail", json={**SMTP_BODY, "password": None, "from_name": "MANABI 学び"})
    assert r.json()["password_set"] is True
    assert client.post("/api/v1/admin/mail/test").json()["sent_to"] == "u***@example.com"
    assert outbox[-1]["pw"] == "Rahasia-SMTP-99" and outbox[-1]["to"] == "user@example.com"
    from app.db.session import SessionLocal
    from sqlalchemy import text
    with SessionLocal() as s:
        raw = " ".join(s.execute(text("select ciphertext from app_secrets")).scalars())
    assert "Rahasia-SMTP-99" not in raw and "smtp.example.com" not in raw


def test_enroll_emails_student_id_without_password(client, outbox):
    register_admin(client, email="admin@example.com")
    client.post("/api/v1/auth/login", json={"email": "admin@example.com", "password": "Password123"})
    client.put("/api/v1/admin/mail", json=SMTP_BODY)
    client.post("/api/v1/auth/logout")
    register(client, email="siswa@example.com")
    r = _enroll(client)
    assert r.status_code == 201
    sid = r.json()["student_id"]
    assert r.json()["email_to"] == "s****@example.com"
    mail = outbox[-1]
    assert mail["to"] == "siswa@example.com" and sid in mail["subject"] and sid in mail["text"] and sid in mail["html"]
    assert "Portal123" not in mail["text"] and "Portal123" not in mail["html"]
    # Kirim ulang
    assert client.post(f"{API}/send-id-email").json()["sent_to"] == "s****@example.com"
    assert len(outbox) == 2


def test_enroll_without_mail_config_still_works(client, outbox):
    register(client)
    r = _enroll(client)
    assert r.status_code == 201 and r.json()["email_to"] is None
    assert outbox == []
    r = client.post(f"{API}/send-id-email")
    assert r.status_code == 503 and r.json()["error"]["code"] == "email_unavailable"
