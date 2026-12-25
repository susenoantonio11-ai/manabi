"""Video halaman (docs/106): publik membaca, hanya admin mengganti, versi lama bisa dipakai lagi."""
import httpx

from tests.conftest import register, register_admin
from tests.test_s3_storage import _browser_upload, _keys, s3, s3_server  # noqa: F401

MP4 = b"\x00\x00\x00\x18ftypisom" + b"\x00" * 500
JPG = b"\xff\xd8\xff\xe0" + b"\x00" * 100
ADMIN, SITE = "/api/v1/admin/site/videos", "/api/v1/site/videos"
FACTS = {"width": 1920, "height": 819, "duration": 12.5}


def _send(client, name, data):
    form = client.post("/api/v1/uploads/presign", json={"scope": "media", "filename": name, "size_bytes": len(data)}).json()
    assert _browser_upload(form, name, data).status_code < 300
    return form["key"]


def _add(client, slot="jlpt-demo", name="demo baru.mp4", data=MP4, poster=JPG):
    return client.post(ADMIN, json={"slot": slot, "filename": name, "video": _send(client, name, data), "poster": _send(client, "sampul.jpg", poster), **FACTS})


def test_replace_restore_reset_delete(client, s3):  # noqa: F811
    register_admin(client)
    assert client.get(SITE).json() == client.get(f"{ADMIN}/sensei").json() == []
    a = _add(client)
    assert a.status_code == 201, a.text
    b = _add(client, data=MP4 + b"dua").json()
    guide = _add(client, slot="class-guide").json()
    live = {x["slot"]: x["id"] for x in client.get(SITE).json()}
    assert live == {"jlpt-demo": b["id"], "class-guide": guide["id"]}
    r = client.get(f"{SITE}/{b['id']}/file", follow_redirects=False)
    assert r.status_code == 307 and httpx.get(r.headers["location"]).content == MP4 + b"dua"
    poster = httpx.get(client.get(f"{SITE}/{b['id']}/poster", follow_redirects=False).headers["location"])
    assert poster.content == JPG and poster.headers["content-type"] == "image/jpeg"

    old = a.json()["id"]
    assert client.get(f"{SITE}/{old}/file", follow_redirects=False).status_code == 404  # versi lama tidak terbuka untuk umum
    assert client.post(f"{ADMIN}/{old}/use").json()["active"] is True
    assert {x["id"] for x in client.get(SITE).json()} == {old, guide["id"]}
    assert client.delete(f"{ADMIN}/{old}").status_code == 409
    assert client.delete(f"{ADMIN}/slot/jlpt-demo").status_code == 204
    assert [x["slot"] for x in client.get(SITE).json()] == ["class-guide"]
    assert client.delete(f"{ADMIN}/{old}").status_code == 204
    assert len(client.get(ADMIN).json()) == 2 and len(_keys(s3)) == 4


def test_wrong_files_never_replace(client, s3):  # noqa: F811
    register_admin(client)
    assert _add(client, data=b"bukan video").status_code == 422
    assert _add(client, poster=b"bukan gambar").status_code == 422
    assert _add(client, slot="lain").status_code == 422
    assert _add(client, name="suara.mp3", data=b"ID3" + b"\x00" * 50).status_code == 415
    assert client.get(SITE).json() == []
    assert _add(client, slot="jft-demo").status_code == 201


def test_only_official(client):
    assert client.get(ADMIN).status_code == 401
    register(client)
    assert client.get(ADMIN).status_code == 403
    assert client.post(ADMIN, json={}).status_code == 403
    assert client.delete(f"{ADMIN}/slot/jlpt-demo").status_code == 403
    assert client.get(SITE).status_code == 200
