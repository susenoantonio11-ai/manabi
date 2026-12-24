"""Subtitle multibahasa video pembahasan Sensei (docs/102)."""
import uuid

import sqlalchemy as sa

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import ExplainerSubtitle, ExplainerVideo
from app.services import subtitles
from tests.conftest import register, register_admin
from tests.test_explainers import _generate, _seed, mock_ai  # noqa: F401

VIDEO = "/api/v1/study/explainers/videos"
SCRIPT = "/api/v1/study/explainers"
SAID = ["Halo semua, hari ini kita belajar ～てもいいですか.", "写真を撮ってもいいですか。", "Artinya bolehkah."]


def _video(db, status="approved", lines=SAID):
    gid, _ = _seed(db)
    caps = [{"start": i, "end": i + 1, "text": t} for i, t in enumerate(lines)]
    x = ExplainerVideo(target_key=f"grammar:{gid}", title="～てもいいですか", lang="id", status=status, source={"questions": []}, source_hash="x", filename="v.mp4",
                       size_bytes=1, mime_type="video/mp4", storage_backend="local", video_key=f"{uuid.uuid4()}.mp4", scenes=[],
                       captions=[*caps, {"start": 1, "end": 2, "text": "catatan papan", "note": True}])
    db.add(x)
    db.commit()
    return x


def _calls(monkeypatch):
    calls, real = [], subtitles._call
    monkeypatch.setattr(subtitles, "_call", lambda *a, **kw: calls.append(kw["content"]) or real(*a, **kw))
    return calls


def test_video_subtitle_is_translated_once_for_everyone(client, db, mock_ai, monkeypatch):  # noqa: F811
    calls = _calls(monkeypatch)
    x = _video(db)
    register(client, email="a@example.com")
    r = client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "km"}).json()
    assert r["state"] == "ready" and [i["source"] for i in r["lines"]] == SAID  # catatan papan tidak diucapkan
    assert "Khmer" in r["lines"][0]["text"] and len(calls) == 1
    register(client, email="b@example.com")
    assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "km"}).json() == r and len(calls) == 1
    # Kalimat yang diperbaiki admin saja yang diterjemahkan lagi, dan terjemahan lama tidak menumpuk
    x.captions = [{**x.captions[0], "text": "Halo, mari belajar."}, *x.captions[1:]]
    db.commit()
    assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "km"}).json()["lines"][0]["source"] == "Halo, mari belajar."
    assert len(calls) == 2 and SAID[2] not in calls[1].split("<lines>")[1]
    row = db.scalar(sa.select(ExplainerSubtitle))
    assert len(row.lines) == 3
    db.delete(x)
    db.commit()
    assert db.scalar(sa.select(sa.func.count()).select_from(ExplainerSubtitle)) == 0


def test_japanese_subtitle_keeps_spoken_japanese(client, db, mock_ai):  # noqa: F811
    x = _video(db)
    register(client)
    r = client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "ja"}).json()
    assert [i["source"] for i in r["lines"]] == [SAID[0], SAID[2]] and r["lines"][0]["tokens"]


def test_long_video_comes_in_parts(client, db, mock_ai, monkeypatch):  # noqa: F811
    calls = _calls(monkeypatch)
    x = _video(db, lines=[f"Kalimat ke {i}." for i in range(70)])
    register(client)
    got = [client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "vi"}).json() for _ in range(3)]
    assert [(g["state"], len(g["lines"])) for g in got] == [("making", 30), ("making", 60), ("ready", 70)] and len(calls) == 3
    assert "Kalimat ke 29." in calls[1].split("</before>")[0]


def test_second_student_waits_instead_of_paying_twice(client, db, mock_ai, monkeypatch):  # noqa: F811
    calls = _calls(monkeypatch)
    x = _video(db)
    register(client)
    with SessionLocal() as other:
        other.execute(sa.select(sa.func.pg_advisory_xact_lock(sa.func.hashtextextended(f"subtitle:{x.id}:th", 0))))
        assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "th"}).json() == {"lang": "th", "state": "making", "lines": []}
    assert not calls and client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "th"}).json()["state"] == "ready"


def test_incomplete_answer_is_not_stored(client, db, mock_ai, monkeypatch):  # noqa: F811
    from app.ai.subtitles import Subtitles
    x = _video(db)
    register(client)
    monkeypatch.setattr(subtitles, "_call", lambda *a, **kw: (Subtitles(lines=[{"n": 1, "text": "Hi"}]), None))
    assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "en"}).status_code == 502
    assert db.scalar(sa.select(ExplainerSubtitle)) is None


def test_cut_answer_is_asked_again_in_smaller_parts(client, db, mock_ai, monkeypatch):  # noqa: F811
    """Uji live 2026-12-24: Khmer dan Myanmar gagal karena jawaban 30 kalimat terpotong."""
    sizes, real = [], subtitles._call

    def call(*a, **kw):
        n = kw["content"].split("<lines>")[1].count("Kalimat")
        sizes.append(n)
        if n > 4:
            e = subtitles._err(502, "ai_too_long", "terpotong")
            e.ai_code = "ai_too_long"
            raise e
        return real(*a, **kw)
    monkeypatch.setattr(subtitles, "_call", call)
    x = _video(db, lines=[f"Kalimat ke {i}." for i in range(10)])
    register(client)
    r = client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "my"}).json()
    assert sizes == [8, 4] and r["state"] == "making" and len(r["lines"]) == 4


def test_access_and_ai_off(client, db, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    x = _video(db, status="review")
    register(client, email="s@example.com")
    assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "en"}).status_code == 404
    assert client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "xx"}).status_code == 422
    register_admin(client)
    r = client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "en"})
    assert r.status_code == 503 and r.json()["error"]["code"] == "ai_not_configured"
    get_provider.cache_clear()


def test_script_subtitles(client, db, mock_ai):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    e = _generate(client, f"grammar:{gid}")[0]
    register(client, email="s@example.com")
    assert client.post(f"{SCRIPT}/{e['id']}/subtitles", json={"lang": "my"}).status_code == 404
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    client.post(f"/api/v1/admin/explainers/{e['id']}/approve")
    client.post("/api/v1/auth/login", json={"email": "s@example.com", "password": "Password123"})
    for _ in range(5):  # Myanmar datang bertahap
        r = client.post(f"{SCRIPT}/{e['id']}/subtitles", json={"lang": "my"}).json()
        if r["state"] == "ready":
            break
    scenes = client.get(SCRIPT, params={"key": f"grammar:{gid}"}).json()[0]["scenes"]
    assert r["state"] == "ready" and {i["source"] for i in r["lines"]} == {s["say"]["id"] for s in scenes}
