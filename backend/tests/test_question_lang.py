"""Soal dalam bahasa siswa (docs/208): akun official menyiapkannya sekali, kelas tidak memanggil AI lagi. Isi di sini karangan."""
import pytest
from sqlalchemy import func, select

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import AuditLog
from app.services import ai_service, ai_store
from tests.conftest import register, register_admin
from tests.test_exam_pack import ADMIN, _questions, _send, _zip


@pytest.fixture
def ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    ai_store._partial.clear()
    yield
    ai_store._partial.clear()
    get_provider.cache_clear()


def _calls(db):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == ai_service.AI_CALL))


def test_official_account_prepares_a_language_once_and_students_read_it_without_ai(client, ai, db, monkeypatch):
    register(client, email="siswa@example.com")
    client.post("/api/v1/auth/logout")
    register_admin(client)
    qs = _questions()
    qs[0]["tip"] = "Lihat kata sebelum kotak."
    rid = _send(client, _zip(questions=qs)).json()[0]["record_id"]
    total = len(qs)
    state = client.get(f"{ADMIN}/{rid}/languages").json()
    assert state["total"] == total and state["chars"] > 0 and len(state["langs"]) == 12 and {x["ready"] for x in state["langs"]} == {0}
    assert _calls(db) == 0      # melihat keadaannya tidak memanggil AI

    ready, rounds = 0, 0
    while ready < total:
        out = client.post(f"{ADMIN}/{rid}/languages", json={"lang": "vi"})
        assert out.status_code == 200, out.text
        assert out.json()["ready"] > ready      # setiap permintaan menambah beberapa soal
        ready, rounds = out.json()["ready"], rounds + 1
    assert rounds > 1
    paid = _calls(db)
    assert client.post(f"{ADMIN}/{rid}/languages", json={"lang": "vi"}).json()["ready"] == total and _calls(db) == paid
    langs = {x["lang"]: x["ready"] for x in client.get(f"{ADMIN}/{rid}/languages").json()["langs"]}
    assert langs["vi"] == total and langs["km"] == 0

    # Siswa, dan AI sudah mati: pembahasan dan terjemahan kalimatnya tetap terbaca
    client.post("/api/v1/auth/logout")
    client.post("/api/v1/auth/login", json={"email": "siswa@example.com", "password": "Password123"})
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    assert client.post(f"{ADMIN}/{rid}/languages", json={"lang": "km"}).status_code == 403
    mine = {"why": "Karena い.", "points": ["Lihat kata sebelum kotak."]}
    got = client.post("/api/v1/study/notes", json={"lang": "vi", "items": [mine, {"why": "Karena い."}, {"why": "Belum pernah ada."}, {}]}).json()["items"]
    assert got[0]["why"].endswith("Karena い.") and got[0]["why"] != "Karena い." and got[0]["points"][0].endswith("Lihat kata sebelum kotak.")
    assert got[1]["why"] == got[0]["why"] and got[1]["points"] == [] and got[2] is None and got[3] is None
    assert client.post("/api/v1/study/notes", json={"lang": "km", "items": [mine]}).json()["items"] == [None]
    assert client.post("/api/v1/study/notes", json={"lang": "id", "items": [mine]}).json()["items"] == [None]
    line = client.post("/api/v1/study/reader", json={"text": "これは word_meaning 0 です。\nあ\nい\nう", "translate": True, "lang": "vi"})
    assert line.status_code == 200 and all(s["translation"] for s in line.json()["sentences"])
    # Petunjuk sebelum menjawab ikut bahasanya
    from app.models import Question, User
    from app.schemas.practice import PrepSessionIn
    from app.services import exam_prep, study_room
    q = db.query(Question).filter_by(question_order=1).one()
    me = db.query(User).filter_by(email="siswa@example.com").one()
    s = exam_prep.start(db, me, PrepSessionIn(exam="jft", level=4, question_ids=[q.id]))
    point = lambda lang: next(h["text"] for h in study_room.hints(db, s, q.id, 3, lang)[0] if h["kind"] == "point")  # noqa: E731
    assert point("id") == "Lihat kata sebelum kotak." and point("km") == point("id")
    assert point("vi").endswith("Lihat kata sebelum kotak.") and point("vi") != point("id")
    assert _calls(db) == paid
