"""Daftar pola JLPT di Add Material (docs/80): lengkap per level, tanpa pola ganda, dan tidak tampil ke siswa."""
from app.models import GrammarPattern
from app.services.grammar_catalog import PATH, entries, level_of
from tests.conftest import register, register_admin

URL = "/api/v1/admin/explainers/patterns"
BODY = {"program": "jlpt", "jlpt_level": 4, "pattern": "～てもいいですか", "meaning_id": "bolehkah saya"}


def test_catalog_is_clean():
    rows = entries()
    assert {e.level for e in rows} == {1, 2, 3, 4, 5}
    assert all(sum(e.level == n for e in rows) >= 40 for n in range(1, 6))
    keys = [k for e in rows for k in e.keys]
    assert len(keys) == len(set(keys)) and all(e.row and len(e.pattern) <= 64 for e in rows)
    for line in PATH.read_text(encoding="utf-8").splitlines():
        if "|" in line and not line.startswith("#"):
            votes = line.split("|")[1].split()
            assert len(votes) >= 2 or votes[0][0] == "o", line


def test_level_rule():
    assert level_of({"n": 3, "d": 3, "j": 2, "o": 2}) == 3
    assert level_of({"d": 2, "j": 1, "o": 1}) == 1
    assert level_of({"n": 2, "j": 3}) == 2
    assert level_of({"d": 3, "j": 2}) == 3
    assert level_of({"o": 2}) == 2


def test_choices_reuse_existing_patterns(client, db):
    register_admin(client)
    n5 = client.get(f"{URL}?level=5").json()
    assert next(c for c in n5 if c["pattern"] == "～てもいいです")["item"] is None
    assert db.query(GrammarPattern).count() == 0  # daftar hanya nama, tidak mengisi database
    made = client.post(URL, json=BODY).json()
    client.post(URL, json={**BODY, "pattern": "ほかならぬ～", "jlpt_level": 1})
    n5 = client.get(f"{URL}?level=5").json()
    hit = [c for c in n5 if c["item"]]
    assert [(c["pattern"], c["item"]["id"]) for c in hit] == [("～てもいいですか", made["item"]["id"])]
    assert not any(c["pattern"] == "～てもいいです" for c in n5)
    n4 = client.get(f"{URL}?level=4").json()
    assert n4[0]["pattern"] == "～てもいいですか" and n4[0]["row"] == ""  # level pilihan guru tetap berlaku
    assert client.get(f"{URL}?level=1").json()[0]["pattern"] == "ほかならぬ～"
    # JFT: pola yang belum ditandai JFT tampil sebagai nama saja
    jft = client.get(f"{URL}?program=jft&level=5").json()
    assert next(c for c in jft if c["pattern"] == "～てもいいですか")["item"] is None
    assert not any(c["in_class"] for c in jft)  # kelas JFT punya susunannya sendiri
    assert client.get(f"{URL}?level=6").status_code == 422


def test_choices_are_admin_only(client):
    register(client)
    assert client.get(f"{URL}?level=5").status_code == 403
