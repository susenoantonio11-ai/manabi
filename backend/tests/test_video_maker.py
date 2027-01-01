"""Membuat video Sensei dari MANABI lewat HeyGen (docs/82): naskah AI, suara, biaya, video dasar, HeyGen, sampai tinjauan.
HeyGen diganti server tiruan, jadi tidak ada saldo yang terpakai."""
import io
import json
import re
import shutil
import uuid

import httpx
import numpy as np
import pytest
import soundfile as sf
from pydantic import SecretStr

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import ExplainerVideo
from app.services import ai_keys, clone_voice, heygen, script_marks, speech, video_maker
from app.services import explainer_video as svc
from app.services.storage import get_storage
from tests.conftest import register, register_admin
from tests.fake_heygen import KEY, VOICE, FakeHeyGen
from tests.test_explainer_videos import ADMIN, INTERNAL, MP4, SEGMENTS, STUDENT, W, _process, _upload, worker  # noqa: F401
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import _browser_upload, _keys, s3, s3_server  # noqa: F401

KEYS = "/api/v1/admin/ai-keys/heygen"


@pytest.fixture
def fake(monkeypatch):
    monkeypatch.setattr(heygen, "_plain", None)
    monkeypatch.setattr(video_maker, "_seen", None)
    f = FakeHeyGen()
    monkeypatch.setattr(get_settings(), "heygen_base_url", f.url)
    monkeypatch.setattr(video_maker, "POLL", 0.0)
    monkeypatch.setattr(video_maker, "kick", lambda vid: None)  # dijalankan langsung oleh test
    monkeypatch.setattr(video_maker.time, "sleep", lambda s: None)
    ai_keys.invalidate()
    clone_voice.forget()
    yield f
    f.server.shutdown()
    ai_keys.invalidate()
    clone_voice.forget()


@pytest.fixture
def voice(monkeypatch):
    """Mesin suara tiruan: 0,1 detik per huruf."""
    said = []

    def render(text, lang, voice="male", **_):
        said.append((lang, text))
        buf = io.BytesIO()
        sf.write(buf, np.full(int(speech.RATE * 0.1 * len(text)), 0.1, "float32"), speech.RATE, format="WAV")
        return buf.getvalue()
    monkeypatch.setattr(speech, "render", render)
    monkeypatch.setattr(speech, "languages", lambda: ["ja", "id", "en"])
    return said


def _key(client):
    r = client.put(KEYS, json={"api_key": KEY})
    assert r.status_code == 200, r.text
    return r


def _base(client, key, worker):  # noqa: F811
    """Video HeyGen lama yang diunggah, dipakai sebagai video dasar."""
    x = _upload(client, key).json()
    assert _process(client, worker[-1]).status_code == 200
    return x["id"]


def _script(client, key, lang="ja"):
    x = client.post(f"{ADMIN}/draft", json={"key": key, "lang": lang}).json()
    r = client.post(f"{ADMIN}/{x['id']}/write", json={"request": "santai", "seconds": 60})
    assert r.status_code == 200, r.text
    return r.json()


def _ready(client, key):
    x = _script(client, key)
    assert client.post(f"{ADMIN}/{x['id']}/track", json={}).status_code == 202
    x = client.get(f"{ADMIN}/{x['id']}").json()
    assert x["maker"]["track"]["state"] == "ready", x["maker"]
    return x


def _make(client, x, base, **extra):
    return client.post(f"{ADMIN}/{x['id']}/make", json={"base_id": base, "start": 2, "end": 60, "mode": "speed", "track": x["maker"]["track"]["id"], **extra})


def _worker_base(client, job):
    """AI Worker menyiapkan video dasar."""
    info = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W).json()
    assert "make_base" in info, info
    assert "suara-" in info["make_base"]["voice"]  # HeyGen menolak video dasar yang suaranya hening
    assert info["make_base"]["start"] == 2 and info["make_base"]["end"] == 60 and info["make_base"]["seconds"] > 1
    assert _browser_upload(info["upload"], "dasar.mp4", MP4 + b"dasar").status_code < 300
    r = client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={"run": job["run"], "width": 1920, "height": 1080, "duration": 30, "segments": []})
    assert r.status_code == 200, r.text


@pytest.fixture
def ready(client, db, s3, worker, fake, voice, mock_ai):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    key = f"grammar:{gid}"
    base = _base(client, key, worker)
    _key(client)
    return client, db, key, base, worker, fake, s3


def test_key_is_checked_encrypted_and_hidden(client, db, fake):
    register_admin(client)
    assert client.get(KEYS).json()["configured"] is False
    bad = client.put(KEYS, json={"api_key": "x" * 40})
    assert bad.status_code == 422 and "ditolak" in bad.text and "x" * 40 not in bad.text
    r = _key(client)
    assert r.json() == {**r.json(), "configured": True, "last4": KEY[-4:], "balance": "$12.50"} and KEY not in r.text
    from app.models import AppSecret
    assert KEY not in db.get(AppSecret, "ai.heygen_api_key").ciphertext
    assert [k["provider"] for k in client.get("/api/v1/admin/ai-keys").json()["keys"]] == ["gemini", "anthropic", "openai"]
    assert client.delete(KEYS).json()["configured"] is False
    register(client, email="siswa@example.com")
    for call in (client.get(KEYS), client.put(KEYS, json={"api_key": KEY}), client.get(f"{ADMIN}/bases"), client.post(f"{ADMIN}/{uuid.uuid4()}/track", json={})):
        assert call.status_code == 403


def test_whole_flow_until_student(ready):
    client, db, key, base, worker, fake, s3 = ready  # noqa: F811
    x = _ready(client, key)
    assert [p["kind"] for p in x["script"]] == ["opening", "intro", "pattern", "example", "summary", "closing"]
    assert not [c for c in fake.calls if c[0] in ("POST /v3/assets", "POST /v3/lipsyncs")]  # belum memakai saldo
    assert httpx.get(client.get(f"{ADMIN}/{x['id']}/track-url").json()["url"]).headers["content-type"] == "audio/mpeg"
    listed = client.get(f"{ADMIN}/bases").json()
    assert [b["id"] for b in listed] == [base] and httpx.get(listed[0]["url"]).content == MP4
    p = client.get(f"{ADMIN}/{x['id']}/price", params={"mode": "precision"}).json()
    assert p["key_ready"] and p["official"] and p["unit"] == "usd" and p["balance"] == "$12.50" and p["cost"] == pytest.approx(p["seconds"] / 60 * 1.74, abs=0.02)

    r = _make(client, x, base)
    assert r.status_code == 202, r.text
    assert r.json()["status"] == "processing" and r.json()["maker"]["state"] == "base" and worker[-1]["job_id"] == x["id"]
    assert _make(client, x, base).status_code == 409  # tombol tertekan dua kali
    assert client.delete(f"{ADMIN}/{base}").status_code == 409  # video dasarnya sedang dipakai
    _worker_base(client, worker[-1])
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["state"] == "submit"
    assert client.delete(f"{ADMIN}/{x['id']}").status_code == 409  # jangan membuang yang sedang dibuat
    video_maker.run(uuid.UUID(x["id"]))
    assert len(fake.jobs) == 1 and next(iter(fake.jobs.values()))["body"]["mode"] == "speed"
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["maker"]["state"] == "done" and y["status"] == "processing" and y["maker"]["base"]["id"] == base
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    assert get_storage("s3").get(row.original_key) == MP4 + b"dasar"
    assert not [k for k in _keys(s3) if "suara-" in k]  # berkas sementara dibersihkan

    # Selanjutnya sama dengan video yang diunggah
    job = worker[-1]
    info = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W).json()
    assert "make_base" not in info and _browser_upload(info["upload"], "f.mp4", MP4).status_code < 300
    said = [{"start": 3.0 * i, "end": 3.0 * i + 2.5, "text": p["text"]} for i, p in enumerate(x["script"])]
    assert client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={"run": job["run"], "width": 960, "height": 960, "duration": 20, "keyed": True, "segments": said, "look": svc.LOOK}).status_code == 200
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "review" and all(m["score"] >= 90 for m in y["match"]) and [s["kind"] for s in y["scenes"]] == [p["kind"] for p in x["script"]]
    assert y["voice"].startswith("VOICEVOX:") and "Supertonic" not in y["voice"]
    assert [b["id"] for b in client.get(f"{ADMIN}/bases").json()] == [base]  # hasil buatan tidak menjadi video dasar
    register(client, email="siswa@example.com")
    client.post("/api/v1/auth/login", json={"email": "siswa@example.com", "password": "Password123"})
    assert client.get(STUDENT, params={"key": key}).json() == []  # belum disetujui admin


def test_script_change_needs_new_voice_and_is_not_overwritten(ready, voice):
    client, _, key, base, *_ = ready
    x = _ready(client, key)
    again = client.post(f"{ADMIN}/{x['id']}/write", json={})
    assert again.status_code == 409 and again.json()["error"]["code"] == "script_exists"
    parts = [{**p, "text": p["text"] + ("もう一度言います。" if p["kind"] == "intro" else "")} for p in x["script"]]
    y = client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts}).json()
    assert y["maker"]["track"] is None
    assert _make(client, x, base).json()["error"]["code"] == "voice_required"
    assert client.get(f"{ADMIN}/{x['id']}/price", params={"mode": "speed"}).status_code == 409
    client.post(f"{ADMIN}/{x['id']}/track", json={})
    assert _make(client, x, base).json()["error"]["code"] == "voice_changed"  # suara lama yang didengarkan
    assert client.post(f"{ADMIN}/{x['id']}/write", json={"replace": True}).status_code == 200
    parts[1]["text"] = ""
    client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts})
    assert client.post(f"{ADMIN}/{x['id']}/track", json={}).json()["error"]["code"] == "empty_parts"


def _until_submit(ready):
    client, _, key, base, worker, *_ = ready  # noqa: F811
    x = _ready(client, key)
    assert _make(client, x, base).status_code == 202
    _worker_base(client, worker[-1])
    return x


def test_lost_reply_is_not_paid_twice(ready):
    client, *_, fake, _ = ready
    x = _until_submit(ready)
    fake.lose = 2
    fake.fail["GET /v3/lipsyncs/id"] = [(500, {}), (429, {"code": "rate_limit_exceeded"})]
    video_maker.run(uuid.UUID(x["id"]))
    sent = [i for n, i in fake.calls if n == "POST /v3/lipsyncs"]
    assert len(sent) == 2 and len(set(sent)) == 1 and len(fake.jobs) == 1
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["state"] == "done"


def test_no_balance_returns_to_script(ready):
    client, *_, fake, s3 = ready  # noqa: F811
    x = _until_submit(ready)
    fake.fail["POST /v3/lipsyncs"] = [(402, {"code": "insufficient_credit", "message": "Insufficient credit"})]
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "Saldo API HeyGen tidak cukup" in y["maker"]["error"] and y["maker"]["track"]["state"] == "ready"
    assert not fake.jobs and _make(client, y, ready[3]).status_code == 202  # tinggal menekan lagi, suaranya tidak dibuat ulang


def test_heygen_failure_returns_to_script(ready):
    client, *_, fake, _ = ready
    x = _until_submit(ready)
    fake.result = "failed"
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "Face not found" in y["maker"]["error"]


def test_finished_video_survives_outage(ready, monkeypatch):
    """Hasil yang sudah ditagih tidak hilang: Proses ulang hanya mengunduhnya lagi."""
    client, *_, fake, _ = ready
    x = _until_submit(ready)
    real = video_maker.heygen.download
    monkeypatch.setattr(video_maker.heygen, "download", lambda *a: (_ for _ in ()).throw(video_maker.heygen.HeyGenError("putus", temporary=True)))
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "failed" and "tidak dibuat dua kali" in y["error"] and y["maker"]["state"] == "fetch"
    monkeypatch.setattr(video_maker.heygen, "download", real)
    assert client.post(f"{ADMIN}/{x['id']}/retry").json()["status"] == "processing"
    video_maker.run(uuid.UUID(x["id"]))
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["state"] == "done" and len(fake.jobs) == 1


def test_worker_failure_and_missing_key(ready):
    client, _, key, base, worker, *_ = ready  # noqa: F811
    x = _ready(client, key)
    client.delete(KEYS)
    assert _make(client, x, base).json()["error"]["code"] == "heygen_key_required"
    p = client.get(f"{ADMIN}/{x['id']}/price", params={"mode": "speed"}).json()
    assert p["official"] is False and p["balance"] is None and p["cost"] == pytest.approx(p["seconds"] / 60 * 0.84, abs=0.02)
    _key(client)
    assert _make(client, x, base, start=58).status_code == 422
    assert _make(client, x, base).status_code == 202
    job = worker[-1]
    client.post(f"{INTERNAL}/{job['job_id']}/failed", json={"run": job["run"], "message": "Gambar video dasar tidak bisa dibaca"}, headers=W)
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "tidak bisa dibaca" in y["maker"]["error"]


def test_only_one_process_works_on_a_video(ready, db):
    client, *_, fake, _ = ready
    x = _until_submit(ready)
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    video_maker._set(row, lease="lain", lease_at=video_maker._now().isoformat())
    db.commit()
    video_maker.run(row.id)
    assert not fake.jobs


def test_upload_still_takes_over_the_script(ready):
    """Fitur lama: naskah yang sama tetap bisa direkam di HeyGen lalu diunggah."""
    client, _, key, _, worker, *_ = ready  # noqa: F811
    x = _ready(client, key)
    y = _upload(client, key).json()
    assert y["id"] == x["id"] and y["maker"] is None and _process(client, worker[-1]).status_code == 200


def test_mixed_language_voice(voice):
    assert video_maker._voice_lang("今日のテーマです。", "id") == "ja" and video_maker._voice_lang("Artinya たい, ingin.", "id") == "id"
    text = "Kalimat pertama. " * 60
    got = video_maker.pieces(text)
    assert all(len(p) <= video_maker.CHUNK for p in got) and " ".join(got).split() == text.split()


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="butuh ffmpeg")
def test_base_loops_forward_and_back(tmp_path):
    pytest.importorskip("cv2")
    import subprocess

    import cv2

    from app.worker import sensei_base
    from app.worker.audio import AudioError
    src = tmp_path / "src.mp4"
    # Kecerahan naik terus, jadi arah putarnya bisa dibaca dari gambar
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=320x180:r=25:d=8", "-f", "lavfi", "-i", "sine=d=8", "-vf",
                    "format=gray,geq=lum='20+N'", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "10", "-c:a", "aac", str(src)], check=True)
    voice, quiet = tmp_path / "suara.mp3", tmp_path / "hening.mp3"
    for f, a in ((voice, "sine=f=440:d=19.5"), (quiet, "anullsrc=d=5")):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", a, "-c:a", "libmp3lame", str(f)], check=True)
    out = tmp_path / "o.mp4"
    seen = []
    with pytest.raises(AudioError, match="kosong"):
        sensei_base.build(src, quiet, out, tmp_path, 1.0, 7.0, 20.0, 5_000_000)
    info = sensei_base.build(src, voice, out, tmp_path, 1.0, 7.0, 20.0, 5_000_000, seen.append)
    assert info["duration"] == pytest.approx(20, abs=0.1) and (info["width"], info["height"]) == (320, 180) and seen == sorted(seen)
    assert sensei_base.loudness(out) > -25  # suara barunya ada di dalam video
    cap, light = cv2.VideoCapture(str(out)), []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        light.append(float(f.mean()))
    assert len(light) == pytest.approx(500, abs=2)
    step = np.abs(np.diff(light))
    assert step.max() < 4, "sambungan melompat"  # satu bingkai berbeda sekitar 1
    assert light[140] > light[5] + 100 and light[290] < light[140] - 100 and light[440] > light[290] + 100


def _cloned(client, x, voice=VOICE):
    r = client.post(f"{ADMIN}/{x['id']}/track", json={"voice": voice})
    assert r.status_code == 202, r.text
    return client.get(f"{ADMIN}/{x['id']}").json()


def test_own_heygen_voice(ready, fake, voice):
    client, db, key, base = ready[:4]
    x = _ready(client, key)
    got = client.get(f"{ADMIN}/voices").json()
    assert [(v["id"], v["same"]) for v in got["items"]] == [(f"{VOICE}#eleven", True), (VOICE, False)] and got["char_price"] > 0  # yang belum siap tidak ditawarkan
    assert x["maker"]["track"]["voice"] is None and not fake.spoken  # suara MANABI tidak memakai saldo
    said = len(voice)
    y = _cloned(client, x)
    t = y["maker"]["track"]
    assert t["state"] == "ready" and t["voice"] == VOICE and t["seconds"] > 3 and len(voice) == said
    assert fake.spoken and all("～" not in d["text"] and d["model"] == "heygen-voice-1" for d in fake.spoken)
    assert fake.spoken[0]["language"] == "ja"
    # Ditekan lagi, atau kembali dari suara MANABI: tidak dibayar dua kali
    paid = len(fake.spoken)
    assert _cloned(client, x)["maker"]["track"]["id"] == t["id"]
    assert _cloned(client, x, None)["maker"]["track"]["voice"] is None
    y = _cloned(client, x)
    assert y["maker"]["track"]["voice"] == VOICE and len(fake.spoken) == paid
    assert _make(client, y, base).status_code == 202
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    row.gen = {**row.gen, "state": "done"}
    assert video_maker.voice_credit(row) == "HeyGen Voice"
    assert client.post(f"{ADMIN}/{x['id']}/track", json={"voice": "lain"}).status_code in (409, 422)


def test_own_voice_troubles(ready, fake):
    client = ready[0]
    x = _ready(client, ready[2])
    assert client.post(f"{ADMIN}/{x['id']}/track", json={"voice": "lain"}).status_code == 422
    fake.fail["POST /v3/models/audio/tts"] = [(402, {"code": "insufficient_credit", "message": "x"})]
    t = _cloned(client, x)["maker"]["track"]
    assert t["state"] == "failed" and "Saldo" in t["error"]
    fake.fail["POST /v3/models/audio/tts"] = [(429, {"code": "rate_limit_exceeded", "message": "x"})]
    assert _cloned(client, x)["maker"]["track"]["state"] == "ready"
    fake.fail["GET /v3/models/audio/voices"] = [(500, {"message": "x"})]
    got = client.get(f"{ADMIN}/voices").json()
    assert got["items"] == [] and got["note"]


def test_old_clone_uses_starfish(ready, fake):
    fake.old_clone = True
    assert _cloned(ready[0], _ready(ready[0], ready[2]))["maker"]["track"]["state"] == "ready"
    assert fake.spoken and all("model" not in d for d in fake.spoken)
    assert sum(n == "POST /v3/models/audio/tts" for n, _ in fake.calls) == 1  # mesinnya tetap sampai akhir


def test_clone_language_hint(monkeypatch):
    seen = []
    monkeypatch.setattr(clone_voice.heygen, "speak", lambda v, t, lang, e: seen.append((t, lang)) or b"x")
    monkeypatch.setattr(clone_voice, "get_storage", lambda: type("S", (), {"get": lambda s, k: (_ for _ in ()).throw(clone_voice.StorageError("x")), "put_at": lambda *a: None})())
    for t in ("例文です。", "Halo semua.", "Pola ～間 berarti selama."):
        clone_voice.say("v", t, "id")
    assert seen == [("例文です。", "ja"), ("Halo semua.", "id"), ("Pola 間 berarti selama.", None)]


def test_official_voice(client, db, s3, fake, monkeypatch):  # noqa: F811
    """Suara resmi (docs/85): dinyalakan admin, disimpan sekali, dan pelajaran tetap bersuara saat HeyGen gagal."""
    url = "/api/v1/admin/official-voice"
    register_admin(client)
    server = []
    monkeypatch.setattr(speech.tts, "enabled", lambda: True)
    monkeypatch.setattr(speech.tts, "synthesize", lambda t, voice="male", speed=1.0, level=None: server.append(t) or fake.sound(5))
    monkeypatch.setattr(speech, "prepare", lambda *a, **k: None)
    speech._mem.clear()
    speech._known.clear()
    assert client.get(url).json()["items"] == [] and speech.narrator() == "male"  # kunci belum diisi
    _key(client)
    assert client.put(url, json={"voice": "lain"}).status_code == 422
    r = client.put(url, json={"voice": VOICE}).json()
    assert r["voice"] == VOICE and r["chars"] >= 110 and speech.narrator() == f"klon:{VOICE}"
    data, used = speech.narrate("これは例文です。", "ja")
    assert used == f"klon:{VOICE}" and len(fake.spoken) == 1 and not server
    speech._mem.clear()
    assert speech.narrate("これは例文です。", "ja") == (data, used) and len(fake.spoken) == 1  # tidak dibayar lagi
    fake.fail["POST /v3/models/audio/tts"] = [(402, {"code": "insufficient_credit", "message": "x"})]
    assert speech.narrate("次の例文です。", "ja")[1] == "male" and server == ["次の例文です。"]
    assert speech.narrate("次の例文です。", "ja")[1] == used  # setelah saldo diisi, suara resminya dibuat
    assert client.put(url, json={"voice": None}).json()["voice"] is None and speech.narrator() == "male"
    register(client, email="siswa2@example.com")
    client.post("/api/v1/auth/login", json={"email": "siswa2@example.com", "password": "Password123"})
    assert client.put(url, json={"voice": VOICE}).status_code == 403


def _save(client, x, rich, says=None, n=1):
    """Tulis satu bagian naskah dengan tag."""
    parts = [{**p, "text": script_marks.plain(rich), "rich": rich} if i == n else p for i, p in enumerate(x["script"])]
    r = client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts, **({} if says is None else {"says": says})})
    assert r.status_code == 200, r.text
    return r.json()


def test_marks():
    t = "[warm] [open arms] 皆さん、[pause 1s]こんにちは。 [happy] Siap? [bukan tag]"
    assert script_marks.plain(t) == "皆さん、こんにちは。 Siap? [bukan tag]"
    assert script_marks.write(script_marks.split(t)) == "[warm] [open arms] 皆さん、 [pause 1s] こんにちは。 [happy] Siap? [bukan tag]"
    assert script_marks.strip(t, "tone", "gesture", "pause") == script_marks.plain(t)
    assert script_marks.respell("間と間に", [{"word": "間", "say": "あいだ"}, {"word": "間に", "say": "あいだに"}]) == "あいだとあいだに"


def test_tags_reach_the_voice_but_not_the_board(ready, fake, voice):
    client, db, key, *_ = ready
    x = _save(client, _script(client, key), "[warm] [happy] 眠いです。 [pause 2s] [open arms] [calm] 会議の間です。", [{"word": "間", "say": "あいだ"}])
    assert x["script"][1]["text"] == "眠いです。会議の間です。" and x["script"][1]["rich"].startswith("[warm] [happy] 眠い") and x["maker"]["says"] == [{"word": "間", "say": "あいだ"}]
    y = _cloned(client, x)
    said = [d for d in fake.spoken if "です。" in d["text"]]
    assert {"[extremely happy] 眠いです。", "[calm] 会議のあいだです。"} <= {d["text"] for d in said} and all(d["language"] == "ja" for d in said)
    gen = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(gen)
    (at, name), = gen.gen["track"]["gestures"]
    assert name == "open arms" and at > 2  # sesudah jeda dua detik
    # Suara MANABI: nada tidak terkirim, jeda dan cara baca tetap dipakai
    voice.clear()
    z = client.post(f"{ADMIN}/{x['id']}/track", json={}).json()
    z = client.get(f"{ADMIN}/{x['id']}").json()
    assert ("ja", "会議のあいだです。") in voice and not [t for _, t in voice if "[" in t]
    # Hanya nadanya yang diubah: suara MANABI masih berlaku, suara klon tidak
    assert _save(client, z, "眠いです。 [pause 2s] [open arms] 会議の間です。")["maker"]["track"] is not None
    _cloned(client, x)
    assert _save(client, z, "[serious] 眠いです。 [pause 2s] 会議の間です。")["maker"]["track"] is None
    # Klien lama yang hanya mengirim kalimat tidak merusak naskah, dan kalimat baru membuang tag lamanya
    parts = [{**p, "text": "新しい文です。"} if i == 1 else p for i, p in enumerate(y["script"])]
    w = client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts}).json()
    assert w["script"][1]["text"] == "新しい文です。" and "rich" not in w["script"][1] and w["maker"]["says"]


def test_style_only_adds_tags(ready):
    client, _, key, *_ = ready
    x = _save(client, _script(client, key), "一つ目です。[pause 1s] 二つ目です。")
    r = client.post(f"{ADMIN}/{x['id']}/style", json={"style": "auto", "intensity": "strong"})
    assert r.status_code == 200, r.text
    y = r.json()
    assert [p["text"] for p in y["script"]] == [p["text"] for p in x["script"]] and y["maker"]["style"]["style"] == "auto"
    assert "[open arms]" in y["script"][0]["rich"] and "[pause 1s]" in y["script"][1]["rich"] and not y["script"][-1]["rich"].endswith("]")
    z = client.post(f"{ADMIN}/{x['id']}/style", json={"style": "friendly", "gestures": False}).json()
    assert not any("[open arms]" in p.get("rich", "") for p in z["script"])
    n = client.post(f"{ADMIN}/{x['id']}/style", json={"style": "none"}).json()
    assert n["script"][1]["rich"] == "一つ目です。 [pause 1s] 二つ目です。" and "rich" not in n["script"][0]
    assert client.post(f"{ADMIN}/{x['id']}/style", json={"style": "custom"}).status_code == 422


def test_avatar_moves_by_direction(ready, fake, worker):  # noqa: F811
    client, db, key, *_ = ready
    x = _save(client, _script(client, key), "[thumbs up] よくできました。")
    x = _cloned(client, x)
    got = client.get(f"{ADMIN}/avatars").json()
    assert [(a["id"], a["modes"]) for a in got["items"]] == [("look-1", ["avatar-6-turbo", "avatar-6"])]  # avatar lama tidak menerima arahan gerak
    p = client.get(f"{ADMIN}/{x['id']}/price", params={"mode": "avatar-6-turbo"}).json()
    assert p["official"] is False and p["note"] is None and p["cost"] == pytest.approx(p["seconds"] / 60 * 3, abs=0.02)
    body = {"mode": "avatar-6-turbo", "avatar_id": "look-1", "track": x["maker"]["track"]["id"]}
    assert client.post(f"{ADMIN}/{x['id']}/make", json={**body, "avatar_id": "look-2"}).status_code == 422
    sent = len(worker)
    r = client.post(f"{ADMIN}/{x['id']}/make", json=body)
    assert r.status_code == 202 and r.json()["maker"]["state"] == "submit" and r.json()["maker"]["avatar"]["name"] == "Sensei jas biru" and len(worker) == sent
    video_maker.run(uuid.UUID(x["id"]))
    job, = fake.jobs.values()
    assert "giving a thumbs-up gesture when you say" in job["body"]["motion_prompt"] and job["body"]["engine"] == {"type": "heygen-avatar-6-turbo"}
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["maker"]["state"] == "done" and len(worker) == sent + 1  # lanjut ke latar dan papan seperti biasa


def _direct(client, x, mode="avatar-6", voice=f"{VOICE}#eleven"):
    p = client.get(f"{ADMIN}/{x['id']}/price", params={"mode": mode, "voice": voice})
    assert p.status_code == 200, p.text
    return p.json(), {"direct": True, "avatar_id": "look-1", "mode": mode, "voice": voice, "track": p.json()["mark"]}


def test_one_process(ready, fake, worker, db):  # noqa: F811
    """Suara, mulut, dan gerakan dari satu kiriman: tidak ada suara atau video dasar yang dibuat lebih dulu (docs/97)."""
    client, _, key, *_ = ready
    x = _save(client, _script(client, key), "[happy] [open arms] 一つ目です。 [pause 1s] 二つ目です。")
    url = f"{ADMIN}/{x['id']}"
    p, body = _direct(client, x)
    assert p["official"] is False and p["cost"] == pytest.approx(p["seconds"] / 60 * 6, abs=0.02) and p["seconds"] > 2
    # Yang ditolak sebelum ada saldo terpakai
    assert client.get(f"{url}/price", params={"mode": "speed", "voice": f"{VOICE}#eleven"}).status_code == 422
    assert client.get(f"{url}/price", params={"mode": "avatar-6", "voice": VOICE}).status_code == 422
    assert client.post(f"{url}/make", json={**body, "voice": "lain#eleven", "track": client.get(f"{url}/price", params={"mode": "avatar-6", "voice": "lain#eleven"}).json()["mark"]}).status_code == 422
    x = _save(client, x, "[happy] [open arms] 一つ目です。 [pause 1s] 三つ目です。")
    assert client.post(f"{url}/make", json=body).json()["error"]["code"] == "script_changed"
    assert not fake.jobs
    p, body = _direct(client, x)
    r = client.post(f"{url}/make", json=body)
    assert r.status_code == 202 and r.json()["maker"]["state"] == "submit" and r.json()["maker"]["direct"], r.text
    assert client.post(f"{url}/make", json=body).status_code == 409  # tertekan dua kali
    video_maker.run(uuid.UUID(x["id"]))
    (job,) = fake.jobs.values()
    said = job["body"]["script"]
    assert "[happy] 一つ目です。" in said and '<break time="1s"/>' in said and "open arms" not in said and "[pause" not in said
    assert "when you say '一つ目です'" in job["body"]["motion_prompt"] and job["body"]["engine"] == {"type": "heygen-avatar-6"}
    assert not fake.assets and not fake.same and not fake.spoken
    y = client.get(url).json()
    assert y["maker"]["state"] == "done" and y["status"] == "processing" and worker[-1]["job_id"] == x["id"]
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    assert video_maker.voice_credit(row) == "ElevenLabs lewat HeyGen"


def test_one_process_refused_returns_script(ready, fake):
    client, _, key, *_ = ready
    x = _script(client, key)
    _, body = _direct(client, x)
    fake.fail["POST /v3/videos"] = [(400, {"code": "invalid", "message": "Script not accepted"})]
    assert client.post(f"{ADMIN}/{x['id']}/make", json=body).status_code == 202
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "Script not accepted" in y["maker"]["error"] and y["script"] == x["script"]
    # Berpindah ke suara dulu tetap jalan sesudahnya
    x = _cloned(client, x)
    assert client.post(f"{ADMIN}/{x['id']}/make", json={"mode": "avatar-6", "avatar_id": "look-1", "track": x["maker"]["track"]["id"]}).json()["maker"]["direct"] is False


def test_same_settings_as_last_heygen_video(ready, fake, monkeypatch):
    client = ready[0]
    assert client.get(f"{ADMIN}/avatars").json()["like"] is None

    def video(n, title, avatar, engine):
        return ({"id": f"v{n}", "status": "completed", "title": title, "created_at": 1700000000 + n},
                {"scenes": [{"elements": [{"type": "avatar", "avatar_id": avatar, "engine": engine}], "script": [{"text": "a", "voice_id": VOICE}]}]})
    fake.library = [video(1, "Lama", "look-1", "avatar_v"), video(2, "～がする", "look-1", "avatar_vi"), video(3, "Avatar umum", "orang-lain", "avatar_vi"),
                    ({"id": "v4", "status": "completed", "title": "Tanpa susunan", "created_at": 1700000004}, None), video(5, "MANABI ～間", "look-1", "avatar_v")]
    monkeypatch.setattr(video_maker, "_seen", None)
    assert client.get(f"{ADMIN}/avatars").json()["like"] == {"avatar": "look-1", "mode": "avatar-6", "voice": VOICE, "title": "～がする"}
    fake.library = [({"id": "v9", "status": "completed", "title": "Aneh", "created_at": 1}, {"scenes": ["aneh"]})]
    monkeypatch.setattr(video_maker, "_seen", None)
    got = client.get(f"{ADMIN}/avatars").json()
    assert got["like"] is None and got["items"]


def test_own_recording(ready, fake, db):
    client, _, key, base, *_ = ready
    x = client.post(f"{ADMIN}/draft", json={"key": key, "lang": "id"}).json()

    def send(data):
        return client.post(f"{ADMIN}/{x['id']}/track-audio", files={"file": ("suara.wav", data, "audio/wav")})
    assert send(b"bukan suara").status_code == 422
    quiet = io.BytesIO()
    sf.write(quiet, np.zeros(speech.RATE * 5), speech.RATE, format="WAV")
    assert "hening" in send(quiet.getvalue()).text
    r = send(fake.sound(60))
    assert r.status_code == 200, r.text
    t = r.json()["maker"]["track"]
    assert t["own"] and t["state"] == "ready" and t["seconds"] == pytest.approx(5.3, abs=1)
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    assert video_maker.voice_credit(row) is None
    assert client.post(f"{ADMIN}/{x['id']}/make", json={"base_id": base, "mode": "speed", "track": t["id"]}).status_code == 202


def test_ai_usage_group():
    assert ai_keys._PURPOSE_GROUP["video_script"] == "learning" and get_provider


def test_stuck_download_is_resumed(monkeypatch, tmp_path):
    """Sambungan yang nyaris berhenti disambung ulang dari bagian terakhir, bukan ditunggu."""
    import threading
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    data, ranges = bytes(range(256)) * 400, []

    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            at = int((self.headers.get("Range") or "bytes=0-")[6:-1])
            ranges.append(at)
            self.send_response(206 if at else 200)
            self.send_header("Content-Length", str(len(data) - at))
            self.end_headers()
            try:
                if len(ranges) == 1:  # macet setelah 1000 byte, lalu menetes
                    self.wfile.write(data[:1000])
                    for i in range(1000, 1040):
                        self.wfile.write(data[i:i + 1])
                        threading.Event().wait(0.05)
                elif len(ranges) == 2:  # putus di tengah
                    self.wfile.write(data[at:50000])
                    self.close_connection = True
                else:
                    self.wfile.write(data[at:])
            except OSError:
                pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setattr(get_settings(), "heygen_base_url", "http://127.0.0.1")
    monkeypatch.setattr(heygen, "STALL", 0.5)
    monkeypatch.setattr(heygen, "RETRY", 0)
    dst = tmp_path / "suara"
    assert heygen.download(f"http://127.0.0.1:{server.server_address[1]}/a", dst, 10**6) == len(data)
    assert dst.read_bytes() == data and len(ranges) == 3 and ranges[1] >= 1000 and ranges[2] == 50000
    server.shutdown()


def test_slow_voice_is_not_called_failed(ready, monkeypatch):
    """Satu potongan yang lama tidak disangka gagal selama prosesnya masih berjalan."""
    import threading
    from datetime import timedelta

    from app.db.session import SessionLocal
    client = ready[0]
    x = _ready(client, ready[2])
    monkeypatch.setattr(video_maker, "BEAT", 0.1)
    monkeypatch.setattr(video_maker, "TRACK_STALE", timedelta(seconds=0.6))
    real, seen = heygen.speak, []

    def slow(*a):
        if not seen:
            for _ in range(12):
                threading.Event().wait(0.1)
                with SessionLocal() as db:
                    seen.append(video_maker.track(db.get(ExplainerVideo, uuid.UUID(x["id"])))["state"])
        return real(*a)
    monkeypatch.setattr(heygen, "speak", slow)
    assert _cloned(client, x)["maker"]["track"]["state"] == "ready"
    assert set(seen) == {"making"}


def test_same_voice_as_heygen_videos(ready, fake, db, monkeypatch):
    """Suara dengan mesin dan setelan video HeyGen milik user: contoh dulu, biaya terukur, dibayar sekali."""
    client = ready[0]
    monkeypatch.setattr(clone_voice, "POLL", 0)
    x = _ready(client, ready[2])
    same = f"{VOICE}#eleven"
    assert client.get(f"{ADMIN}/voices").json()["minute"] is None
    assert client.post(f"{ADMIN}/{x['id']}/sample", json={"voice": VOICE}).status_code == 422
    fake.fail["POST /v3/videos"] = [(402, {"code": "insufficient_credit", "message": "x"})]
    assert client.post(f"{ADMIN}/{x['id']}/sample", json={"voice": same}).status_code == 202
    s = client.get(f"{ADMIN}/{x['id']}").json()["maker"]["sample"]
    assert s["state"] == "failed" and "Saldo" in s["error"] and not fake.same
    fake.fail["POST /v3/videos"] = [(429, {"code": "rate_limit_exceeded", "message": "x"})]
    client.post(f"{ADMIN}/{x['id']}/sample", json={"voice": same})
    s = client.get(f"{ADMIN}/{x['id']}").json()["maker"]["sample"]
    assert s["state"] == "ready" and s["cost"] == {"cost": 0.1, "unit": "usd"} and len(fake.same) == 1
    minute = client.get(f"{ADMIN}/voices").json()["minute"]
    assert minute["unit"] == "usd" and 0 < minute["cost"] < 10
    assert client.get(f"{ADMIN}/{x['id']}/sample-url").status_code == 200
    # Seluruh naskah: kalimat contoh dipakai lagi, dan API suara biasa tidak dipakai
    t = _cloned(client, x, same)["maker"]["track"]
    assert t["state"] == "ready" and t["voice"] == same and t["done"] == t["total"] and t["seconds"] > 3 and not fake.spoken
    assert len(fake.same) == len(set(fake.same)) > 1 and all("～" not in v for v in fake.same)
    n = len(fake.same)
    _cloned(client, x)
    assert _cloned(client, x, same)["maker"]["track"]["state"] == "ready" and len(fake.same) == n
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    row.gen = {**row.gen, "state": "done"}
    assert video_maker.voice_credit(row) == "ElevenLabs lewat HeyGen"


def test_same_voice_failure_is_told_and_retried(ready, fake, monkeypatch):
    client = ready[0]
    monkeypatch.setattr(clone_voice, "POLL", 0)
    x = _ready(client, ready[2])
    fake.result = "failed"
    t = _cloned(client, x, f"{VOICE}#eleven")["maker"]["track"]
    assert t["state"] == "failed" and "Face not found" in t["error"]
    fake.result = "completed"
    assert _cloned(client, x, f"{VOICE}#eleven")["maker"]["track"]["state"] == "ready"


def test_strong_style_is_heard(ready, fake, monkeypatch):
    """Kekuatan Kuat mengubah yang dikirim ke mesin suara, dan suara lama ditandai perlu dibuat lagi (docs/91)."""
    client, _, key, *_ = ready
    monkeypatch.setattr(clone_voice, "POLL", 0)
    same = f"{VOICE}#eleven"
    x = _save(client, _script(client, key), "一つ目です。")
    url = f"{ADMIN}/{x['id']}"
    client.post(f"{url}/sample", json={"voice": same})
    assert _cloned(client, x, same)["maker"]["stale"] is False and set(fake.stability) == {0.5} and not any("[" in t for t in fake.same)
    # Gaya halus: tag pendek, setelan sama dengan video lama
    y = client.post(f"{url}/style", json={"style": "auto", "intensity": "subtle"}).json()["maker"]
    assert y["track"] is None and y["stale"] is True and y["sample"]["old"] is True
    fake.same.clear()
    _cloned(client, x, same)
    assert set(fake.stability) == {0.5} and any(re.search(r"\[[a-z]+\]", t) for t in fake.same)
    # Gaya kuat: tag diulang di setiap anak kalimat, mesin dan setelannya tetap sama dengan video HeyGen lama
    z = client.post(f"{url}/style", json={"style": "mine", "intensity": "strong"}).json()
    assert z["maker"]["style"]["style"] == "mine"
    client.post(f"{url}/sample", json={"voice": same})
    s = client.get(url).json()["maker"]["sample"]
    assert s["state"] == "ready" and s["old"] is False and any("こんにちは" in t and "[" in t and "一つ目" not in t for t in fake.same)
    assert _cloned(client, x, same)["maker"]["stale"] is False and set(fake.stability) == {0.5} and len(fake.same) == len(set(fake.same))


def test_script_is_read_like_the_old_videos(ready, fake, monkeypatch):
    """Beberapa bagian dibacakan sekaligus, dengan tag pendek dan jeda di dalam naskah, tanpa tag gestur (docs/92)."""
    client, db, key, *_ = ready
    monkeypatch.setattr(clone_voice, "POLL", 0)
    x = _save(client, _script(client, key), "[surprised] [point] Eh, awas! [pause 0.5s] [warm] [happy] Kamu, coba jawab. Siap?")
    _cloned(client, x, f"{VOICE}#eleven")
    body = next(t for t in fake.same if "awas" in t)
    assert '[surprised] Eh, [surprised] awas! <break time="0.5s"/> [warm] [happy] Kamu, [happy] coba jawab. Siap?' in body
    assert "point" not in body and "\n\n" in body and len(fake.same) == 2
    long = " ".join(f"[calm] Kalimat nomor {i}, bagian ini. [pause 0.5s]" for i in range(90))
    _save(client, x, long)
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    got = video_maker._whole(row)
    assert len(got) > 4 and all(len(t) <= video_maker.WHOLE + 5 for t in got) and "".join(got).count('<break time="0.5s"/>') == 90


def test_gestures_are_tied_to_words(ready):
    """Arahan gerak memakai susunan yang sama dengan video HeyGen milik user."""
    client, db, key, *_ = ready
    x = _save(client, _script(client, key), "[point] Lihat papan, ya. Kamu bisa. [thumbs up] Kamu bisa! [hand on heart] 触らないでください。")
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    db.refresh(row)
    text, calm = video_maker.motion(row)
    assert text.startswith("Do each of these gestures exactly once") and not calm
    assert "attention when you say 'Lihat papan'; giving a thumbs-up gesture the second time you say 'Kamu bisa'; placing a hand on the heart to convey sincerity when you say '触らないでください'." in text
    _save(client, x, " ".join(f"[point] Kata {i} yang panjang sekali." for i in range(40)))
    db.refresh(row)
    text, _ = video_maker.motion(row)
    assert text.count("when you say") == 9 and len(text) <= heygen.MOTION_MAX and "'Kata 0 yang'" in text and "'Kata 39 yang'" in text


def test_ai_script_fits_the_limit(ready, monkeypatch):
    """Video dari naskah AI paling lama 2 menit, termasuk salam dan jeda (docs/236, dulu 1:20 di docs/94)."""
    from app.ai import mock_enrichment
    from app.ai.video_script import VideoScript, VideoScriptPart
    client, _, key, *_ = ready
    asked = []

    def long(text):
        asked.append(text)
        say = "今日はとても大切な文法を一緒に勉強します。"
        kinds = [("intro", None), ("pattern", None), ("example", 1), ("example", 2), ("points", None), ("compare", None), ("question", 1), ("answer", 1), ("summary", None)]
        return VideoScript(parts=[VideoScriptPart(kind=k, ref=r, text=say * 10) for k, r in kinds])
    monkeypatch.setattr(mock_enrichment, "mock_video_script", long)
    x = client.post(f"{ADMIN}/draft", json={"key": key, "lang": "ja"}).json()
    y = client.post(f"{ADMIN}/{x['id']}/write", json={"seconds": 300, "replace": True}).json()
    kinds = [p["kind"] for p in y["script"]]
    assert len(asked) == 2 and "terlalu panjang" in asked[1]
    assert sum(speech.seconds(p["text"], "ja") for p in y["script"]) + video_maker.PAUSES * 0.5 <= video_maker.LIMIT
    assert kinds[0] == "opening" and kinds[-1] == "closing" and kinds.count("example") == 1 and {"intro", "pattern", "summary"} <= set(kinds)
    assert not {"points", "compare", "question", "answer"} & set(kinds) and all(p["text"].endswith("。") for p in y["script"][1:-1])


def test_whole_sheet_is_read_as_written(ready, fake, worker, monkeypatch):  # noqa: F811
    """Naskah satu lembar: tanpa salam otomatis, satu papan, dan contoh suaranya tetap pendek (docs/94)."""
    client, db, key, *_ = ready
    monkeypatch.setattr(clone_voice, "POLL", 0)
    x = client.post(f"{ADMIN}/draft", json={"key": key, "lang": "id"}).json()
    lines = ["[happy] [open arms] 皆さん、こんにちは！まなび先生です。", "Hari ini kita main game! [pause 0.5s]", "[calm] 電車に乗っているあいだ、ずっと寝ていました。"]
    parts = [{"kind": "opening" if i == 0 else "example", "text": video_maker.script_marks.plain(t), "rich": t} for i, t in enumerate(lines)]
    x = client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts, "sheet": True}).json()
    assert x["maker"]["sheet"] and x["maker"]["rates"]["avatar-6"] == 6 and [p["kind"] for p in x["script"]] == ["points"] * 3
    assert x["script"][0]["rich"] == lines[0]  # salam yang ditulis sendiri tidak diganti
    x = client.post(f"{ADMIN}/{x['id']}/style", json={"style": "mine", "intensity": "strong"}).json()
    assert x["maker"]["sheet"] and len(x["script"]) == 3
    x = _cloned(client, x, f"{VOICE}#eleven")
    assert len(fake.same) == 2  # dikirim bersamaan, jadi urutannya bebas
    hello = next(t for t in fake.same if "まなび先生" in t)
    assert "game" not in hello
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    row.script = [{**row.script[0], "text": "Kalimat ini cukup panjang untuk dibaca. " * 60, "rich": ""}]
    got = video_maker._whole(row)
    assert len(got[0]) <= video_maker.OPEN and all(len(t) <= video_maker.WHOLE for t in got) and len(got) == 4
    db.rollback()
    body = {"mode": "avatar-6-turbo", "avatar_id": "look-1", "track": x["maker"]["track"]["id"]}
    assert client.post(f"{ADMIN}/{x['id']}/make", json=body).status_code == 202
    video_maker.run(uuid.UUID(x["id"]))
    db.expire_all()
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    assert len(row.script) == 1 and "game" in row.script[0]["text"] and "[" not in row.script[0]["text"]
    empty = client.post(f"{ADMIN}/draft", json={"key": key, "lang": "en"}).json()
    client.put(f"{ADMIN}/{empty['id']}/script", json={"parts": [{"kind": "points", "text": ""}], "sheet": True})
    assert client.post(f"{ADMIN}/{empty['id']}/track", json={"voice": None}).status_code == 422


def test_plain_image_is_uploaded_once_and_replaced(ready, fake, monkeypatch):
    """HeyGen menolak gambar yang ditulis langsung di kiriman studio. Gambarnya diunggah sekali, dan diunggah lagi bila hilang."""
    client = ready[0]
    monkeypatch.setattr(clone_voice, "POLL", 0)
    x, same = _ready(client, ready[2]), f"{VOICE}#eleven"
    assert _cloned(client, x, same)["maker"]["track"]["state"] == "ready" and len(fake.same) > 1 and len(fake.assets) == 1
    fake.assets.clear()
    fake.fail["POST /v3/videos"] = [(400, {"code": "asset_not_found", "message": "Asset not found"})]
    _save(client, x, "別の文です。")
    url = f"{ADMIN}/{x['id']}/sample"
    monkeypatch.setattr(video_maker, "_sample_text", lambda *a: "別の文です。")
    client.post(url, json={"voice": same})
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["sample"]["state"] == "failed"
    client.post(url, json={"voice": same})
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["sample"]["state"] == "ready" and len(fake.assets) == 1


def _other_base(client, db, key, worker):  # noqa: F811
    vid = _base(client, key, worker)
    row = db.get(ExplainerVideo, uuid.UUID(vid))
    row.size_bytes += 1  # rekaman lain, bukan berkas yang sama
    db.commit()
    return vid


def test_repair_from_itself_is_stopped_before_paying(ready, fake, monkeypatch):
    """Perbaikan yang terlanjur dikirim dengan gerakannya sendiri kembali bisa dipilih ulang, tanpa saldo terpakai."""
    client, db, key, base, worker, *_ = ready
    monkeypatch.setattr(clone_voice, "sound_of", lambda path: fake.sound(60))
    x = client.post(f"{ADMIN}/{base}/repair").json()
    with monkeypatch.context() as m:
        m.setattr(video_maker, "_own_moves", lambda *a: set())
        assert _make(client, x, base).status_code == 202
    _worker_base(client, worker[-1])
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "Pilih video lain" in y["maker"]["error"] and y["maker"]["track"]["state"] == "ready"
    assert not fake.jobs and not fake.assets


def test_upload_that_stops_is_told_and_continued(ready, fake, monkeypatch):
    """Berkas yang sudah sampai tidak dikirim ulang, gangguannya terlihat, dan yang tidak pernah sampai kembali menjadi naskah."""
    client = ready[0]
    x, seen = _until_submit(ready), []
    fake.fail["POST /v3/assets"] = [(500, {})]
    real = heygen.upload

    def upload(src, name, mime):
        if name == "dasar.mp4" and len([s for s in seen if s[0] == name]) == 0:
            seen.append((name, client.get(f"{ADMIN}/{x['id']}").json()["maker"]["retry"]))
            raise heygen.HeyGenError("Kiriman ke HeyGen terlalu lama", temporary=True)
        seen.append((name, client.get(f"{ADMIN}/{x['id']}").json()["maker"]["retry"]))
        return real(src, name, mime)
    monkeypatch.setattr(heygen, "upload", upload)
    video_maker.run(uuid.UUID(x["id"]))
    assert [n for n, _ in seen] == ["suara.mp3", "suara.mp3", "dasar.mp4", "dasar.mp4"] and "HTTP 500" in seen[1][1] and "terlalu lama" in seen[3][1]
    assert client.get(f"{ADMIN}/{x['id']}").json()["maker"]["state"] == "done" and len(fake.jobs) == 1


def test_upload_never_arrives(ready, fake):
    client = ready[0]
    x = _until_submit(ready)
    fake.fail["POST /v3/assets"] = [(500, {})] * 20
    video_maker.run(uuid.UUID(x["id"]))
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "draft" and "belum terpakai" in y["maker"]["error"] and not fake.jobs


def test_upload_has_a_total_limit(fake, db, monkeypatch, tmp_path):
    monkeypatch.setattr(heygen.ai_keys, "effective_key", lambda p: KEY)
    f = tmp_path / "a.mp4"
    f.write_bytes(b"x" * 300_000)
    assert heygen.upload(f, "a.mp4", "video/mp4")
    monkeypatch.setattr(heygen, "UPLOAD_MAX", -1)
    with pytest.raises(heygen.HeyGenError) as e:
        heygen.upload(f, "a.mp4", "video/mp4")
    assert e.value.temporary and "terlalu lama" in str(e.value)


def test_stiff_gestures_are_replaced(ready, fake, monkeypatch):
    """Gerakan diganti dari video dasar, sedangkan suara, papan, dan video asalnya tidak berubah (docs/95)."""
    client, db, key, base, worker, _, s3 = ready
    monkeypatch.setattr(clone_voice, "sound_of", lambda path: fake.sound(60))
    before = client.get(f"{ADMIN}/{base}").json()
    script = client.post(f"{ADMIN}/draft", json={"key": key, "lang": before["lang"]}).json()  # naskah lain yang sedang ditulis
    r = client.post(f"{ADMIN}/{base}/repair")
    assert r.status_code == 201, r.text
    x = r.json()
    assert x["status"] == "draft" and x["maker"]["repair"] and x["parent_id"] == base and x["maker"]["track"]["state"] == "ready"
    assert not [c for c in fake.calls if c[0] in ("POST /v3/assets", "POST /v3/lipsyncs")]
    assert client.post(f"{ADMIN}/{base}/repair").json()["id"] == x["id"]  # ditekan dua kali = satu perbaikan
    assert client.post(f"{ADMIN}/draft", json={"key": key, "lang": before["lang"]}).json()["id"] == script["id"]
    assert client.post(f"{ADMIN}/{x['id']}/write", json={"request": "", "seconds": 60}).json()["error"]["code"] == "repair_only"
    assert next(v for v in client.get(ADMIN).json() if v["id"] == x["id"])["repair"]
    assert client.get(f"{ADMIN}/{x['id']}/price", params={"mode": "speed"}).json()["cost"] > 0

    # Gerakan dari video itu sendiri tidak mengubah apa pun, jadi tidak ditawarkan dan ditolak (laporan user 2026-12-24)
    other = _other_base(client, db, key, worker)
    assert {b["id"] for b in client.get(f"{ADMIN}/bases").json()} == {base, other}
    assert [b["id"] for b in client.get(f"{ADMIN}/bases", params={"repair": x["id"]}).json()] == [other]
    assert _make(client, x, base).json()["error"]["code"] == "base_same"
    assert _make(client, x, other).status_code == 202
    _worker_base(client, worker[-1])
    video_maker.run(uuid.UUID(x["id"]))
    job = worker[-1]
    info = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W).json()
    assert info["picture_only"] and _browser_upload(info["upload"], "f.mp4", MP4).status_code < 300
    assert client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={"run": job["run"], "width": 960, "height": 960, "duration": 5.3, "keyed": True, "segments": [], "look": svc.LOOK}).status_code == 200
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "review" and all(y[k] == before[k] for k in ("scenes", "heard", "script", "voice"))
    assert [c["text"] for c in y["captions"]] == [c["text"] for c in before["captions"]]
    after = client.get(f"{ADMIN}/{base}").json()
    assert after["status"] == before["status"] and after["version"] == before["version"]
    # Kalimat di hasilnya tetap bisa diperbaiki seperti video lain
    line = y["captions"][1]
    r = client.post(f"{ADMIN}/{x['id']}/fix", json={"fixes": [{"line": 1, "action": "voice", "text": "例文です。", "speak": "", "start": line["start"], "end": line["end"], "exact": False}]})
    assert r.status_code == 202 and not r.json()["maker"]["repair"], r.text
    silent = io.BytesIO()
    sf.write(silent, np.zeros(speech.RATE * 5), speech.RATE, format="WAV")
    monkeypatch.setattr(clone_voice, "sound_of", lambda path: silent.getvalue())
    assert client.post(f"{ADMIN}/{base}/repair").status_code == 422
