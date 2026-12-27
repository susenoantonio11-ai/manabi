"""Papan pelajaran yang disusun akun official di Smart Classroom (docs/149)."""
from tests.conftest import register, register_admin

ADMIN = "/api/v1/admin/explainers/boards"
STUDENT = "/api/v1/study/explainers"
KEY = "kanji:見"


def _line(text, role="meaning", **extra):
    return {"start": 0, "end": 0.5, "text": text, "note": True, "role": role, **extra}


def _version(client):
    return client.get(f"{STUDENT}/version", params={"key": KEY}).json()["version"]


def test_admin_edits_board_and_students_see_it(client):
    register_admin(client)
    before = _version(client)
    r = client.put(ADMIN, json={"key": KEY, "captions": [_line("melihat"), _line("毎日テレビを見る。", "example"), _line("tidak di papan", None)]})
    assert r.status_code == 200, r.text
    assert [c["text"] for c in r.json()["captions"]] == ["melihat", "毎日テレビを見る。"]
    assert any(t.get("r") for t in r.json()["captions"][1]["tokens"])  # furigana dibuat server
    assert _version(client) != before
    first = _version(client)
    client.put(ADMIN, json={"key": KEY, "captions": [_line("memandang")]})
    assert _version(client) != first

    client.cookies.clear()
    register(client, email="siswa@example.com")
    shown = client.get(f"{STUDENT}/boards", params={"key": [KEY, "kanji:行"]}).json()
    assert [(b["key"], b["captions"][0]["text"]) for b in shown] == [(KEY, "memandang")]
    assert client.put(ADMIN, json={"key": KEY, "captions": [_line("x")]}).status_code == 403
    assert client.delete(ADMIN, params={"key": KEY}).status_code == 403


def test_empty_board_is_refused_and_reset_restores(client):
    register_admin(client)
    assert client.put(ADMIN, json={"key": KEY, "captions": [_line("  ")]}).status_code == 422
    assert client.put(ADMIN, json={"key": "salah", "captions": [_line("a")]}).status_code == 422
    client.put(ADMIN, json={"key": KEY, "captions": [_line("melihat")]})
    assert client.delete(ADMIN, params={"key": KEY}).status_code == 204
    assert client.get(f"{STUDENT}/boards", params={"key": KEY}).json() == []
