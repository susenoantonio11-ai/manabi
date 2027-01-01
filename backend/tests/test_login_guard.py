"""Pengaman login (docs/235): batas per akun, centang bukan robot, kode kedua, dan atur ulang kata sandi."""
import time

import pytest
from sqlalchemy import select, update

from app.models import AppSecret, AuditLog, PasswordReset, RefreshToken, StudentAccount, User, UserTotp
from app.services import captcha, login_guard, mailer
from tests.conftest import register, register_admin

V1, GOOD, NEW = "/api/v1", "Password123", "KataBaru456"


def login(client, password=GOOD, email="user@example.com", **more):
    client.cookies.clear()
    return client.post(f"{V1}/auth/login", json={"email": email, "password": password, **more})


def code(r):
    return r.json()["error"]["code"]


def student(db, email="user@example.com", sid="MNB-27-00001", password="Siswa12345"):
    from app.core.security import hash_password
    user = db.scalar(select(User).where(User.email == email))
    db.add(StudentAccount(user_id=user.id, student_id=sid, full_name="Siswa Uji", target_level="N5", password_hash=hash_password(password)))
    db.commit()
    return sid


# ------------------------------------------------------------------ batas per akun

def test_account_locks_across_addresses_and_both_doors(client, db, monkeypatch):
    register(client)
    sid = student(db)
    ip = {"now": "203.0.113.1"}
    for where in ("auth", "student_portal"):
        monkeypatch.setattr(f"app.api.v1.endpoints.{where}.client_ip", lambda _: ip["now"])
    for i in range(login_guard.LIMIT):
        ip["now"] = f"203.0.113.{i + 10}"
        r = login(client, "Salah12345") if i % 2 else client.post(f"{V1}/student-portal/login", json={"student_id": sid, "password": "salah"})
        assert r.status_code == 401
    r = login(client)
    assert r.status_code == 429 and code(r) == "too_many_attempts"
    assert client.post(f"{V1}/student-portal/login", json={"student_id": sid, "password": "Siswa12345"}).status_code == 429
    db.execute(update(AuditLog).where(AuditLog.action.in_(login_guard.FAILS)).values(created_at=AuditLog.created_at - login_guard.WINDOW))
    db.commit()
    assert login(client).status_code == 200


def test_owner_is_not_locked_out_by_a_stranger(client, monkeypatch):
    ip = {"now": "198.51.100.1"}
    monkeypatch.setattr("app.api.v1.endpoints.auth.client_ip", lambda _: ip["now"])
    register(client)
    assert login(client).status_code == 200
    ip["now"] = "203.0.113.9"
    for _ in range(login_guard.LIMIT):
        login(client, "Salah12345")
    assert login(client).status_code == 429
    ip["now"] = "198.51.100.1"
    assert login(client).status_code == 200


def test_unknown_accounts_are_counted_without_what_was_typed(client, db, monkeypatch):
    ip = {"now": "203.0.113.20"}
    for where in ("auth", "student_portal"):
        monkeypatch.setattr(f"app.api.v1.endpoints.{where}.client_ip", lambda _: ip["now"])
    register_admin(client)
    assert login(client, email="tidakada@example.com").status_code == 401
    ip["now"] = "203.0.113.21"
    assert client.post(f"{V1}/student-portal/login", json={"student_id": "MNB-27-99999", "password": "salah"}).status_code == 401
    assert login_guard.failed_today(db) == (2, 2)
    rows = db.scalars(select(AuditLog).where(AuditLog.action.in_(login_guard.UNKNOWN))).all()
    assert len(rows) == 2 and not any(r.user_id or r.entity_id or r.meta for r in rows)


# ------------------------------------------------------------------ centang bukan robot

@pytest.fixture
def turnstile(client, db, monkeypatch):
    answers = {"ok": True, "basi": False, "mati": None}
    monkeypatch.setattr(captcha, "verify", lambda secret, token: answers[token] if secret == "rahasia-turnstile" else False)
    register_admin(client, email="admin@example.com")
    body = {"site_key": "0x4AAAAAAAuji", "secret": "rahasia-turnstile", "token": "ok"}
    assert client.get(f"{V1}/auth/options").json() == {"captcha": None, "reset_email": False}
    bad = client.put(f"{V1}/admin/captcha", json={**body, "secret": "salah-salah-salah"})
    assert bad.status_code == 422 and code(bad) == "captcha_keys"
    assert client.get(f"{V1}/admin/captcha").json() == {"site_key": None}
    r = client.put(f"{V1}/admin/captcha", json=body)
    assert r.status_code == 200 and "rahasia" not in r.text
    assert all("turnstile" not in x.ciphertext for x in db.scalars(select(AppSecret)))
    client.cookies.clear()


def test_captcha_guards_register_and_login(client, turnstile):
    assert client.get(f"{V1}/auth/options").json()["captcha"] == "0x4AAAAAAAuji"
    r = client.post(f"{V1}/auth/register", json={"email": "a@example.com", "password": GOOD, "display_name": "A", "captcha": "basi"})
    assert r.status_code == 403 and code(r) == "captcha_failed"
    assert client.post(f"{V1}/auth/register", json={"email": "a@example.com", "password": GOOD, "display_name": "A", "captcha": "ok"}).status_code == 201
    assert login(client, email="a@example.com", captcha="basi").status_code == 403
    assert login(client, email="a@example.com", captcha="ok").status_code == 200


def test_without_captcha_only_a_few_times(client, turnstile):
    """Aplikasi Android, pemblokir iklan, dan Cloudflare yang mati tidak mengunci siapa pun, tetapi jatahnya sedikit."""
    register(client, email="b@example.com")
    for i in range(captcha.FREE - 1):
        assert login(client, email="b@example.com", **({"captcha": "mati"} if i % 2 else {})).status_code == 200
    r = login(client, email="b@example.com")
    assert r.status_code == 403 and code(r) == "captcha_required"
    assert login(client, email="b@example.com", captcha="ok").status_code == 200


def test_only_admin_sets_captcha(client):
    register(client)
    assert client.get(f"{V1}/admin/captcha").status_code == 403
    assert client.delete(f"{V1}/admin/captcha").status_code == 403


def test_verify_tells_visitor_mistakes_from_ours(monkeypatch):
    import httpx
    reply = {}
    monkeypatch.setattr(captcha.httpx, "post", lambda *a, **k: httpx.Response(200, json=reply))
    for body, want in (({"success": True}, True), ({"success": False, "error-codes": ["timeout-or-duplicate"]}, False),
                       ({"success": False, "error-codes": ["invalid-input-secret"]}, None)):
        reply.clear()
        reply.update(body)
        assert captcha.verify("s", "t") is want

    def down(*a, **k):
        raise httpx.ConnectError("x")
    monkeypatch.setattr(captcha.httpx, "post", down)
    assert captcha.verify("s", "t") is None


# ------------------------------------------------------------------ kode kedua

def now_code(secret, shift=0):
    return login_guard._code(secret, int(time.time()) // 30 + shift)


def second(client, ticket, typed):
    return client.post(f"{V1}/auth/second-step", json={"ticket": ticket, "code": typed})


@pytest.fixture
def totp(client):
    register_admin(client)
    assert client.post(f"{V1}/auth/totp/begin", json={"password": "Salah12345"}).status_code == 403
    setup = client.post(f"{V1}/auth/totp/begin", json={"password": GOOD}).json()
    assert setup["qr"].startswith("data:image/svg+xml;base64,")
    assert login(client).status_code == 200       # belum berlaku sebelum kodenya terbukti
    assert client.post(f"{V1}/auth/totp/confirm", json={"code": "000000"}).status_code == 409
    codes = client.post(f"{V1}/auth/totp/confirm", json={"code": now_code(setup["secret"], -1)}).json()["codes"]
    return setup["secret"], codes


def test_rfc6238_vector():
    import base64
    assert login_guard._code(base64.b32encode(b"12345678901234567890").decode(), 59 // 30) == "287082"


def test_second_step_needed_and_code_used_once(client, db, totp):
    secret, codes = totp
    assert len(codes) == 8 and secret not in db.scalar(select(UserTotp)).ciphertext
    r = login(client)
    assert r.status_code == 401 and code(r) == "second_step" and not r.headers.get("set-cookie")
    ticket, typed = r.json()["error"]["ticket"], now_code(secret)
    assert client.get(f"{V1}/users/me", headers={"Authorization": f"Bearer {ticket}"}).status_code == 401
    assert second(client, ticket, typed).status_code == 200
    assert client.get(f"{V1}/users/me").status_code == 200
    assert code(second(client, ticket, typed)) == "wrong_code"
    assert second(client, ticket, codes[0].lower()).status_code == 200
    assert client.get(f"{V1}/auth/totp").json() == {"on": True, "backup_left": 7}
    assert second(client, ticket, codes[0]).status_code == 401
    assert code(second(client, "x.y.z", typed)) == "ticket_expired"


def test_second_step_locks_and_covers_student_id(client, db, totp):
    _, codes = totp
    sid = student(db)
    client.cookies.clear()
    r = client.post(f"{V1}/student-portal/login", json={"student_id": sid, "password": "Siswa12345"})
    assert code(r) == "second_step"
    ticket = r.json()["error"]["ticket"]
    ok = second(client, ticket, codes[0])
    assert ok.status_code == 200 and "manabi_student=" in str(ok.headers.get_list("set-cookie"))
    for _ in range(login_guard.OTP_LIMIT):
        assert second(client, ticket, "000000").status_code == 401
    assert second(client, ticket, codes[1]).status_code == 429


def test_turn_off_needs_password_and_code(client, totp):
    _, codes = totp
    off = lambda p, c: client.post(f"{V1}/auth/totp/off", json={"password": p, "code": c}).status_code  # noqa: E731
    assert off("Salah12345", codes[0]) == 403
    assert off(GOOD, "000000") == 409
    assert off(GOOD, codes[0]) == 204
    assert login(client).status_code == 200


def test_learner_has_no_totp(client):
    register(client)
    assert client.get(f"{V1}/auth/totp").status_code == 403


# ------------------------------------------------------------------ atur ulang kata sandi

@pytest.fixture
def mailbox(monkeypatch):
    box = []
    cfg = mailer.SmtpConfig("smtp.example.com", 465, "ssl", "", "noreply@example.com")
    monkeypatch.setattr(mailer, "effective", lambda db: (cfg, "x", "database"))
    monkeypatch.setattr(mailer, "send", lambda c, pw, to, subject, text, html=None, **k: box.append((to, text)))
    return box


def forgot(client, who):
    return client.post(f"{V1}/auth/forgot-password", json={"identifier": who})


def token_of(mail):
    return mail[1].split("#")[1].split()[0]


def reset(client, token, new=NEW):
    return client.post(f"{V1}/auth/reset-password", json={"token": token, "new": new})


def test_reset_account_password_once_and_signs_out(client, db, mailbox):
    register(client)
    a, b = forgot(client, "nobody@example.com"), forgot(client, "USER@example.com")
    assert a.status_code == b.status_code == 202 and a.json() == b.json() and len(mailbox) == 1
    token = token_of(mailbox[0])
    assert db.scalar(select(PasswordReset)).token_hash != token
    assert reset(client, token, "pendek").status_code == 422
    assert reset(client, token).status_code == 204
    assert reset(client, token).status_code == 410
    assert db.scalar(select(RefreshToken)) is None
    assert login(client).status_code == 401 and login(client, NEW).status_code == 200


def test_reset_student_password_leaves_account_password(client, db, mailbox):
    register(client)
    sid = student(db)
    forgot(client, sid.lower())
    assert mailbox[0][0] == "user@example.com" and sid in mailbox[0][1]
    assert reset(client, token_of(mailbox[0])).status_code == 204
    assert client.post(f"{V1}/student-portal/login", json={"student_id": sid, "password": NEW}).status_code == 200
    assert login(client).status_code == 200


def test_reset_expires_unlocks_and_is_limited(client, db, mailbox):
    register(client)
    for _ in range(5):
        forgot(client, "user@example.com")
    assert len(mailbox) == login_guard.RESET_PER_HOUR
    for _ in range(login_guard.LIMIT):
        login(client, "Salah12345")
    db.execute(update(PasswordReset).where(PasswordReset.token_hash == login_guard._hash(token_of(mailbox[0]))).values(expires_at=PasswordReset.created_at))
    db.commit()
    assert reset(client, token_of(mailbox[0])).status_code == 410
    assert reset(client, token_of(mailbox[1])).status_code == 204
    assert reset(client, token_of(mailbox[2])).status_code == 410     # tautan lain ikut mati
    assert login(client, NEW).status_code == 200


def test_reset_keeps_second_step(client, mailbox, totp):
    forgot(client, "user@example.com")
    reset(client, token_of(mailbox[0]))
    assert code(login(client, NEW)) == "second_step"


def test_no_sender_is_told_honestly(client):
    register(client)
    assert forgot(client, "user@example.com").status_code == 503
