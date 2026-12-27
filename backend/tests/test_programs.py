"""Pilih Program + enrollment (paket Program Selection 2026-12-21)."""
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select, text

from app.core.config import get_settings
from app.models import Enrollment, ProgramPackage, StudentAccount
from tests.conftest import register

API = "/api/v1/programs"
STUDENT = {"full_name": "Budi Santoso", "target_level": "N4", "password": "Portal123"}


@pytest.fixture
def gate_on():
    s = get_settings()
    old = s.student_portal_gate
    s.student_portal_gate = True
    yield
    s.student_portal_gate = old


def test_catalog_is_public_and_has_no_invented_prices(client):
    r = client.get(API)
    assert r.status_code == 200
    slugs = [p["slug"] for p in r.json()]
    assert slugs == ["jlpt", "daily", "jft", "business", "kanji"]
    assert all(p["packages"] == [] for p in r.json())


def test_account_without_enrollment_has_no_student_id_and_no_access(client, gate_on):
    register(client)
    mine = client.get(f"{API}/enrollments").json()
    assert mine == {"enrollments": [], "student": None, "has_active": False}
    assert client.get("/api/v1/grammar/facets").status_code == 403


def test_first_free_enrollment_issues_one_permanent_student_id(client, db, gate_on):
    register(client)
    r = client.post(f"{API}/enroll", json={"program": "kanji", "level": "N4", **STUDENT})
    assert r.status_code == 201
    body = r.json()
    assert body["enrollment"]["status"] == "active" and body["student_created"] is True
    sid = body["student"]["student_id"]
    assert client.get("/api/v1/grammar/facets").status_code == 200
    # Program kedua: Student ID sama, data siswa tidak perlu diisi lagi
    r2 = client.post(f"{API}/enroll", json={"program": "daily"})
    assert r2.status_code == 201 and r2.json()["student"]["student_id"] == sid and r2.json()["student_created"] is False
    # Retry program yang sama tidak membuat ganda
    r3 = client.post(f"{API}/enroll", json={"program": "kanji", "level": "N4"})
    assert r3.status_code == 200 and r3.json()["created"] is False
    assert db.scalar(select(text("count(*)")).select_from(StudentAccount)) == 1
    assert db.scalar(select(text("count(*)")).select_from(Enrollment)) == 2
    mine = client.get(f"{API}/enrollments").json()
    assert mine["has_active"] and {e["program"] for e in mine["enrollments"]} == {"kanji", "daily"}


def test_enroll_validation(client):
    assert client.post(f"{API}/enroll", json={"program": "jlpt", **STUDENT}).status_code == 401
    register(client)
    assert client.post(f"{API}/enroll", json={"program": "bundle", **STUDENT}).status_code == 404
    assert client.post(f"{API}/enroll", json={"program": "daily", "level": "N3", **STUDENT}).status_code == 422
    r = client.post(f"{API}/enroll", json={"program": "jlpt"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "student_data_required"
    assert client.post(f"{API}/enroll", json={"program": "jlpt", **STUDENT, "password": "onlyletters"}).status_code == 422
    # Browser tidak bisa memaksa status atau user_id
    r = client.post(f"{API}/enroll", json={"program": "jlpt", **STUDENT, "status": "active", "user_id": str(uuid.uuid4())})
    assert r.status_code == 201
    assert r.json()["enrollment"]["status"] == "active"


def test_paid_package_waits_for_payment_and_issues_no_student_id(client, db, gate_on):
    pkg = ProgramPackage(program="business", name="3 bulan", duration_days=90, price_idr=500000, facilities=["Live class"])
    db.add(pkg)
    db.commit()
    register(client)
    cat = {p["slug"]: p for p in client.get(API).json()}
    assert cat["business"]["packages"][0]["is_paid"] is True
    r = client.post(f"{API}/enroll", json={"program": "business"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "package_required"
    r = client.post(f"{API}/enroll", json={"program": "business", "package_id": str(pkg.id), **STUDENT})
    assert r.status_code == 201
    body = r.json()
    assert body["enrollment"]["status"] == "payment_pending" and body["student"] is None
    assert body["enrollment"]["price_idr"] == 500000
    assert client.get("/api/v1/grammar/facets").status_code == 403
    # Batalkan yang menunggu pembayaran
    c = client.post(f"{API}/enrollments/{body['enrollment']['id']}/cancel")
    assert c.status_code == 200 and c.json()["status"] == "cancelled"
    assert client.post(f"{API}/enrollments/{body['enrollment']['id']}/cancel").status_code == 409


def test_expired_enrollment_locks_learning(client, db, gate_on):
    register(client)
    r = client.post(f"{API}/enroll", json={"program": "jft", **STUDENT})
    assert client.get("/api/v1/grammar/facets").status_code == 200
    e = db.get(Enrollment, uuid.UUID(r.json()["enrollment"]["id"]))
    e.expires_at = datetime.now(UTC) - timedelta(days=1)
    db.commit()
    g = client.get("/api/v1/grammar/facets")
    assert g.status_code == 403 and g.json()["error"]["code"] == "enrollment_required"
    mine = client.get(f"{API}/enrollments").json()
    assert mine["enrollments"][0]["status"] == "expired" and mine["has_active"] is False
    # Bisa mendaftar ulang program yang sama setelah expired
    assert client.post(f"{API}/enroll", json={"program": "jft"}).status_code == 201


def test_other_users_enrollment_cannot_be_cancelled(client, db):
    pkg = ProgramPackage(program="jft", name="1 bulan", duration_days=30, price_idr=100000)
    db.add(pkg)
    db.commit()
    register(client)
    eid = client.post(f"{API}/enroll", json={"program": "jft", "package_id": str(pkg.id)}).json()["enrollment"]["id"]
    client.post("/api/v1/auth/logout")
    register(client, email="other@example.com")
    assert client.post(f"{API}/enrollments/{eid}/cancel").status_code == 404
