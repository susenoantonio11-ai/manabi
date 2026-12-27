"""Jumlah paket dan soal di halaman promosi Smart Exam Room (docs/158): angka nyata, dan hanya level yang dipilih akun official."""
import pytest

from app.models import Question
from app.services import exam_stock
from app.services import mock_blueprint as bp
from tests.conftest import register, register_admin
from tests.test_exam_setup import _kinds

PUBLIC, ADMIN = "/api/v1/site/exam-stock", "/api/v1/admin/site/exam-stock"


@pytest.fixture(autouse=True)
def _fresh():
    exam_stock._saved = None
    yield
    exam_stock._saved = None


def test_nothing_is_public_until_an_official_account_chooses(client, db):
    assert client.get(PUBLIC).json() == {"rows": []}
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
    assert client.get(PUBLIC).json() == {"rows": []}


def test_simulations_follow_the_class_with_the_fewest_questions():
    need = {c.value: n for c, n in bp.TARGET[3].items()}
    full = {c: n * 4 for c, n in need.items()}
    assert exam_stock._simulations("n3", exam_stock.Counter(full)) == 4
    assert exam_stock._simulations("n3", exam_stock.Counter({**full, "listening": need["listening"] * 2 - 1})) == 1
    assert exam_stock._simulations("n3", exam_stock.Counter({**full, "listening": 0})) == 0
    # Kanji dan kosakata satu bagian di JFT
    assert exam_stock._simulations("jft", exam_stock.Counter(kanji=0, vocabulary=26, grammar=26, listening=24, reading=24)) == 2
