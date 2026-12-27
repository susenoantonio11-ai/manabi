"""Jumlah paket dan soal di halaman promosi Smart Exam Room (docs/158): angka nyata, dan hanya level yang dipilih akun official."""
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import Document, LearningMaterial, Question
from app.services import exam_stock
from app.services import mock_blueprint as bp
from tests.conftest import register, register_admin
from tests.test_exam_setup import _kinds

PUBLIC, ADMIN = "/api/v1/site/exam-stock", "/api/v1/admin/site/exam-stock"


@pytest.fixture(autouse=True)
def _fresh(monkeypatch):
    """Selalu menghitung ulang, kecuali tes yang menguji simpanannya."""
    monkeypatch.setattr(exam_stock, "KEEP", -1)
    monkeypatch.setattr(exam_stock, "RECOUNT", -1)
    exam_stock._saved = None
    yield
    exam_stock._saved = None


def test_nothing_is_public_until_an_official_account_chooses(client, db):
    assert client.get(PUBLIC).json()["rows"] == []
    assert client.get(ADMIN).status_code == 401
    register(client)
    assert client.get(ADMIN).status_code == 403
    assert client.put(ADMIN, json={"shown": ["n3"]}).status_code == 403


def test_counts_are_the_questions_every_student_can_open(client, db):
    register_admin(client)
    before = {r["room"]: r for r in client.get(ADMIN).json()["rows"]}
    assert list(before) == ["n5", "n4", "n3", "n2", "n1", "jft"]
    _kinds(client, db, 3, "Paket A", {"fill_blank": 6}, "grammar")
    _kinds(client, db, 3, "Satu berkas kecil", {"fill_blank": 2}, "grammar")
    # Soal milik satu akun belum terlihat siswa lain, jadi tidak ikut dihitung
    after = {r["room"]: r for r in client.get(ADMIN).json()["rows"]}
    assert after == before
    db.query(Question).filter(Question.category == "grammar").update({Question.owner_id: None})
    db.commit()
    after = {r["room"]: r for r in client.get(ADMIN).json()["rows"]}
    assert after["n3"]["packages"] == before["n3"]["packages"] + 1
    assert after["n3"]["questions"]["grammar"] == before["n3"]["questions"]["grammar"] + 8
    assert after["n2"] == before["n2"]

    assert client.put(ADMIN, json={"shown": ["jft", "n3"]}).json()["shown"] == ["n3", "jft"]
    client.cookies.clear()
    assert [r["room"] for r in client.get(PUBLIC).json()["rows"]] == ["n3", "jft"]
    assert client.put(ADMIN, json={"shown": []}).status_code == 401


def test_unknown_level_is_refused_and_can_be_hidden_again(client, db):
    register_admin(client)
    assert client.put(ADMIN, json={"shown": ["n6"]}).status_code == 422
    client.put(ADMIN, json={"shown": ["n5"]})
    assert client.put(ADMIN, json={"shown": []}).json()["shown"] == []
    assert client.get(PUBLIC).json()["rows"] == []


def test_simulations_follow_the_class_with_the_fewest_questions():
    need = {c.value: n for c, n in bp.TARGET[3].items()}
    full = {c: n * 4 for c, n in need.items()}
    assert exam_stock._simulations("n3", exam_stock.Counter(full)) == 4
    assert exam_stock._simulations("n3", exam_stock.Counter({**full, "listening": need["listening"] * 2 - 1})) == 1
    assert exam_stock._simulations("n3", exam_stock.Counter({**full, "listening": 0})) == 0
    # Kanji dan kosakata satu bagian di JFT
    assert exam_stock._simulations("jft", exam_stock.Counter(kanji=0, vocabulary=26, grammar=26, listening=24, reading=24)) == 2


def test_growth_counts_from_the_day_students_could_open_the_question(client, db):
    register_admin(client)
    before = {r["room"]: r for r in client.get(ADMIN).json()["rows"]}["n3"]
    _kinds(client, db, 3, "Paket A", {"fill_blank": 6}, "grammar")
    mine = list(db.scalars(select(Question).where(Question.category == "grammar", Question.owner_id.is_not(None)).order_by(Question.code)))
    now = datetime.now(UTC)
    for q, days in zip(mine, (0, 0, 0, 3, 12, 90), strict=True):
        q.owner_id, q.created_at = None, now - timedelta(days=days)
    db.commit()
    n3 = {r["room"]: r for r in client.get(ADMIN).json()["rows"]}["n3"]
    assert len(n3["added"]) == exam_stock.DAYS
    more = [a - b for a, b in zip(n3["added"], before["added"], strict=True)]
    assert (more[-1], more[-4], more[-13], sum(more)) == (3, 1, 1, 5)
    grammar = [x["count"] for x in n3["new"] if x["category"] == "grammar"]
    assert grammar[:2] == [3, 1]


def test_published_material_counts_from_its_publish_date(client, db):
    register_admin(client)
    _kinds(client, db, 3, "Paket A", {"fill_blank": 6}, "grammar")
    q = db.scalar(select(Question).where(Question.category == "grammar", Question.owner_id.is_not(None)))
    doc = Document(owner_id=q.owner_id, original_filename="n3.pdf", storage_key="t/n3.pdf", mime_type="application/pdf", size_bytes=1, sha256="0" * 64)
    db.add(doc)
    db.flush()
    m = LearningMaterial(owner_id=q.owner_id, source_kind="document", document_id=doc.id, jlpt_level=3)
    db.add(m)
    q.source_document_id = doc.id
    old, published = datetime(2026, 1, 1, tzinfo=UTC), datetime(2026, 3, 1, tzinfo=UTC)
    q.created_at, m.publish_status, m.published_at = old, "published", published
    db.commit()
    assert exam_stock._since(db)[q.id] == published
    q.owner_id = None
    db.commit()
    assert exam_stock._since(db)[q.id] == old


def test_visitors_get_the_last_count_while_a_new_one_runs(db):
    exam_stock._saved = (exam_stock.time.monotonic() - 1, datetime.now(UTC), [])
    with exam_stock._lock:
        assert exam_stock.rows(db)[1] == []


def test_nothing_is_recounted_until_the_bank_changes(client, db, monkeypatch):
    monkeypatch.setattr(exam_stock, "RECOUNT", 600)
    runs = []
    monkeypatch.setattr(exam_stock, "_row", lambda *a: runs.append(1))
    register_admin(client)
    first, _ = exam_stock.rows(db)
    second, _ = exam_stock.rows(db)
    assert second > first and len(runs) == 6
    _kinds(client, db, 3, "Paket A", {"fill_blank": 6}, "grammar")
    exam_stock.rows(db)
    assert len(runs) == 12
