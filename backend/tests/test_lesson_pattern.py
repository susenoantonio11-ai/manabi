"""Pola kalimat baru dari Add Material (docs/70): terlihat siswa, dipakai naskah AI dan video, tidak menimpa yang ada."""
from app.models import GrammarPattern
from app.services.explainer_service import explainer_prompt
from tests.conftest import register, register_admin
from tests.test_explainers import _seed, mock_ai  # noqa: F401

ADMIN = "/api/v1/admin/explainers"
BODY = {"program": "jft", "jlpt_level": 4, "pattern": "～てもいいですか", "meaning_id": "bolehkah saya", "meaning_en": "may I",
        "formation": "V-て + もいいですか", "examples": [{"ja": "ここで写真を撮ってもいいですか。", "id": "Bolehkah saya memotret di sini?"}]}


def _login(client, email):
    client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"})


def test_new_pattern_reaches_students_and_scripts(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    r = client.post(f"{ADMIN}/patterns/suggest", json={"pattern": "～てもいいですか", "jlpt_level": 4, "request": "situasi di kantor"})
    assert r.status_code == 200 and r.json()["draft"]["pattern"] == "～てもいいですか" and len(r.json()["draft"]["examples"]) == 3, r.text
    assert client.get("/api/v1/grammar?level=4").json() == []  # saran belum disimpan
    assert client.post(f"{ADMIN}/patterns", json={**BODY, "meaning_id": ""}).status_code == 422
    r = client.post(f"{ADMIN}/patterns", json=BODY)
    assert r.status_code == 200 and r.json()["created"], r.text
    key, gid = r.json()["key"], r.json()["item"]["id"]
    again = client.post(f"{ADMIN}/patterns", json={**BODY, "pattern": "てもいいですか", "meaning_id": "lain"}).json()
    assert again["key"] == key and not again["created"] and again["item"]["meaning_id"] == "bolehkah saya"
    # Langsung bisa dipakai untuk naskah AI dan naskah HeyGen
    s = client.post(ADMIN, json={"key": key, "modes": ["quick"], "request": "pakai situasi kantor"})
    assert s.status_code == 202 and s.json()[0]["source"]["request"] == "pakai situasi kantor", s.text
    d = client.post("/api/v1/admin/explainer-videos/draft", json={"key": key, "lang": "id"})
    assert d.status_code == 200 and d.json()["title"] == "～てもいいですか"
    assert client.delete(f"{ADMIN}/patterns/{gid}").status_code == 409
    e = client.put(f"{ADMIN}/patterns/{gid}", json={**BODY, "meaning_id": "bolehkah", "program": "jlpt"})
    # Diedit dari kelas JLPT: tanda JFT tidak ikut hilang (docs/188)
    assert e.status_code == 200 and e.json()["item"]["meaning_id"] == "bolehkah" and e.json()["item"]["in_jft"]

    register(client, email="siswa@example.com")
    _login(client, "siswa@example.com")
    assert [g["id"] for g in client.get("/api/v1/grammar?level=4").json()] == [gid]
    assert [g["id"] for g in client.get("/api/v1/grammar?jft=true").json()] == [gid]
    for call in (client.post(f"{ADMIN}/patterns", json=BODY), client.post(f"{ADMIN}/patterns/suggest", json={"pattern": "x", "jlpt_level": 4}),
                 client.put(f"{ADMIN}/patterns/{gid}", json=BODY), client.delete(f"{ADMIN}/patterns/{gid}")):
        assert call.status_code == 403


def test_seed_pattern_is_reused_not_changed(client, db):
    gid, _ = _seed(db)
    register_admin(client)
    r = client.post(f"{ADMIN}/patterns", json={**BODY, "pattern": "～たい"}).json()
    assert r["item"]["id"] == gid and r["item"]["in_jft"] and not r["created"]
    assert client.put(f"{ADMIN}/patterns/{gid}", json=BODY).status_code == 403
    assert client.delete(f"{ADMIN}/patterns/{gid}").status_code == 403
    db.expire_all()
    assert db.query(GrammarPattern).one().meaning_id == "ingin melakukan"


def test_class_pattern_is_shared_with_jft_and_back(client, db):
    """Pola kelas JLPT dipakai juga di kelas JFT: polanya tetap satu, jadi kunci videonya sama (docs/188)."""
    gid, _ = _seed(db)
    register_admin(client)
    assert client.get("/api/v1/grammar?jft=true").json() == []
    r = client.post(f"{ADMIN}/jft-patterns", json={"on": [gid]})
    assert r.status_code == 200 and r.json()["changed"] == [gid], r.text
    assert client.post(f"{ADMIN}/jft-patterns", json={"on": [gid]}).json()["changed"] == []
    assert [g["id"] for g in client.get("/api/v1/grammar?jft=true").json()] == [gid]
    assert len(client.get("/api/v1/grammar").json()) == 1  # tidak ada pola kedua
    assert client.post(f"{ADMIN}/jft-patterns", json={"off": [gid]}).json()["changed"] == [gid]
    assert client.get("/api/v1/grammar?jft=true").json() == []
    register(client, email="siswa@example.com")
    _login(client, "siswa@example.com")
    assert client.post(f"{ADMIN}/jft-patterns", json={"on": [gid]}).status_code == 403


def test_request_is_separate_from_material():
    p = explainer_prompt("quick", "JUDUL: x", 3, "fokus kantor")
    assert p.index("</material>") < p.index("<teacher_request>\nfokus kantor") and "teacher_request" not in explainer_prompt("quick", "JUDUL: x")


def test_pattern_without_example_is_enough_for_a_video(client, db):
    """Isi pelajaran sudah ada di video, jadi arti saja cukup untuk mengunggahnya."""
    register_admin(client)
    r = client.post(f"{ADMIN}/patterns", json={"program": "jlpt", "jlpt_level": 4, "pattern": "～てもいいですか", "meaning_id": "bolehkah saya"})
    assert r.status_code == 200, r.text
    key = r.json()["key"]
    assert client.post(f"{ADMIN}/source", json={"key": key}).status_code == 200
    d = client.post("/api/v1/admin/explainer-videos/draft", json={"key": key, "lang": "id"})
    assert d.status_code == 200 and "bolehkah saya" in str(d.json()["script"]), d.text
