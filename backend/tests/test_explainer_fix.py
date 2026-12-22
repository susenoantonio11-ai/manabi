"""Perbaikan kalimat video avatar tanpa render ulang di HeyGen (docs/70)."""
import shutil
import subprocess

import httpx
import numpy as np
import pytest

from app.services import explainer_video as svc
from app.services import speech, tts, video_board
from app.worker import sensei_video as sv
from tests.conftest import register_admin
from tests.test_explainer_videos import (  # noqa: F401
    ADMIN, HEARD, INTERNAL, SEGMENTS, SOURCE, STUDENT, W, _process, _upload, worker,
)
from tests.test_explainers import _seed
from tests.test_s3_storage import _browser_upload, s3, s3_server  # noqa: F401

RATE = sv.RATE


def test_board_moves_with_fixed_video():
    scenes, captions, _ = video_board.build(SOURCE, SEGMENTS, [], "ja")
    i = next(i for i, c in enumerate(captions) if c["start"] == 24.6)   # diganti suaranya, menjadi 2 detik lebih lama
    j = next(i for i, c in enumerate(captions) if c["start"] == 50.0)   # dipotong
    fixes = [{"line": i, "action": "voice", "text": "成功は努力の結果にほかならない。"}, {"line": j, "action": "cut", "text": ""}]
    line = [{"start": 0, "end": 24.6, "at": 0, "length": 24.6, "line": None}, {"start": 24.6, "end": 28, "at": 24.6, "length": 5.4, "line": i},
            {"start": 28, "end": 50, "at": 30, "length": 22, "line": None}, {"start": 50, "end": 57.1, "at": 52, "length": 0, "line": j},
            {"start": 57.1, "end": 90, "at": 52, "length": 32.9, "line": None}]
    s, c = video_board.retime(scenes, captions, fixes, line)
    assert len(c) == len(captions) - 1 and c[i]["text"] == "成功は努力の結果にほかならない。" and (c[i]["start"], c[i]["end"]) == (24.6, 30.0)
    assert [(x["kind"], x["start"]) for x in s if x["kind"] in ("example", "compare", "closing")] == [
        ("example", 22.6), ("example", 37.6), ("compare", 52.0), ("closing", 75.0)]
    # Papan hilang bila semua kalimatnya dipotong
    only = next(n for n, x in enumerate(scenes) if x["kind"] == "compare")
    k = [n for n, x in enumerate(captions) if video_board.part_of(scenes, x) == only]
    gone, _ = video_board.retime(scenes, captions, [{"line": n, "action": "cut", "text": ""} for n in k],
                                 [{"start": 0, "end": 57.1, "at": 0, "length": 57.1, "line": None}, {"start": 57.1, "end": 62.8, "at": 57.1, "length": 0, "line": k[0]},
                                  {"start": 62.8, "end": 90, "at": 57.1, "length": 27.2, "line": None}])
    assert "compare" not in [x["kind"] for x in gone]


@pytest.fixture
def voice(monkeypatch):
    said = []

    def compose(text, lang, who="male"):
        said.append((text, lang))
        return b"ID3suara"
    monkeypatch.setattr(speech, "compose", compose)
    monkeypatch.setattr(speech, "languages", lambda: ["ja", "id", "en"])
    return said


def test_fix_makes_new_version_and_keeps_live_video(client, db, s3, worker, voice):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    _upload(client, key)
    _process(client, worker[0])
    old = client.get(ADMIN).json()[0]["id"]
    assert client.post(f"{ADMIN}/{old}/approve").json()["status"] == "approved"
    x = client.get(f"{ADMIN}/{old}").json()
    n = next(i for i, c in enumerate(x["captions"]) if c["start"] == 24.6)

    def fix(**f):
        return client.post(f"{ADMIN}/{old}/fix", json={"fixes": [{"line": n, "action": "voice", "start": 24.6, "end": 28, **f}]})
    assert fix(text="").status_code == 422 and fix(text="あ", end=20).status_code == 422 and fix(text="あ", line=99).status_code == 422
    assert fix(action="cut", line=0, start=0, end=3).status_code == 409  # salam pembuka tetap
    r = fix(text="成功は努力の結果にほかならない。", speak="せいこうは努力の結果にほかならない。")
    assert r.status_code == 202, r.text
    new = r.json()
    assert new["id"] != old and new["parent_id"] == old and voice == [("せいこうは努力の結果にほかならない。", "ja")]
    assert client.get(f"{STUDENT}", params={"key": key}).json()[0]["id"] == old  # siswa tetap melihat versi lama
    assert client.delete(f"{ADMIN}/{old}").status_code == 409

    job = worker[-1]
    info = client.post(f"{INTERNAL}/{new['id']}/start", json={"run": job["run"]}, headers=W).json()
    assert httpx.get(info["url"]).content.endswith(b"hasil") and httpx.get(info["fixes"][0]["url"]).content == b"ID3suara"
    _browser_upload(info["upload"], "figure.mp4", b"\x00\x00\x00\x20ftypisom" + b"baru")
    heard = [{**s, "text": "成功は努力の結果にほかならない。"} if s["start"] == 24.6 else s for s in SEGMENTS]
    line = [{"start": 0, "end": 24.6, "at": 0, "length": 24.6}, {"start": 24.6, "end": 28, "at": 24.6, "length": 3.4, "line": n}, {"start": 28, "end": 89.6, "at": 28, "length": 61.6}]
    assert client.post(f"{INTERNAL}/{new['id']}/done", headers=W, json={"run": job["run"], "duration": 89.6, "timeline": line, "segments": heard}).status_code == 200
    y = client.get(f"{ADMIN}/{new['id']}").json()
    assert y["status"] == "review" and y["captions"][n]["text"] == "成功は努力の結果にほかならない。" and y["width"] == 570 and y["keyed"]
    assert not [i for i in y["issues"] if i["level"] == "error"], y["issues"]
    assert client.post(f"{ADMIN}/{new['id']}/approve").json()["status"] == "approved"
    assert [v["id"] for v in client.get(STUDENT, params={"key": key}).json()] == [new["id"]]


def test_fix_fails_honestly_when_voice_is_down(client, db, s3, worker, voice, monkeypatch):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    _upload(client, f"grammar:{gid}")
    _process(client, worker[0])
    old = client.get(ADMIN).json()[0]["id"]

    def down(*a, **k):
        raise tts.TTSUnavailable("Mesin suara sedang sibuk")
    monkeypatch.setattr(speech, "compose", down)
    new = client.post(f"{ADMIN}/{old}/fix", json={"fixes": [{"line": 2, "action": "voice", "text": "別の文です。", "start": 6.7, "end": 10.3}]}).json()
    y = client.get(f"{ADMIN}/{new['id']}").json()
    assert y["status"] == "failed" and "sibuk" in y["error"] and len(worker) == 1
    assert client.post(f"{ADMIN}/voice", json={"text": "別の文です。", "lang": "ja"}).status_code == 503


def _tone(freq, sec, amp=0.3):
    return (np.sin(2 * np.pi * freq * np.arange(int(sec * RATE)) / RATE) * amp * 32767).astype(np.int16)


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg tidak ada")
def test_only_the_wrong_sentence_changes(tmp_path):
    """Video 9 detik: tiga kalimat (nada) dipisah hening, warna gambar berganti tiap kalimat."""
    gap = np.zeros(int(0.5 * RATE), np.int16)
    pcm = np.concatenate([_tone(300, 2.5), gap, _tone(500, 2.5), gap, _tone(700, 2.5), gap])
    (tmp_path / "a.pcm").write_bytes(pcm.tobytes())
    (tmp_path / "v.pcm").write_bytes(_tone(1100, 4, 0.1).tobytes())
    raw = ["-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i"]
    src = tmp_path / "in.mp4"
    color = ";".join(f"color=c={c}:s=64x64:r=25:d=3[c{i}]" for i, c in enumerate(("red", "lime", "blue"))) + ";[c0][c1][c2]concat=n=3[v]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *raw, str(tmp_path / "a.pcm"), "-filter_complex", color, "-map", "[v]", "-map", "0:a",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", str(src)], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", *raw, str(tmp_path / "v.pcm"), str(tmp_path / "v.mp3")], check=True)
    out = tmp_path / "out.mp4"
    # Waktu dari pengenal suara meleset 0,3 detik: harus dibetulkan ke jeda terdekat
    r = sv.revise(src, out, tmp_path, [{"line": 1, "action": "voice", "start": 3.2, "end": 5.6, "exact": False, "audio": tmp_path / "v.mp3"}])
    mid = next(p for p in r["timeline"] if p["line"] == 1)
    assert 2.5 <= mid["start"] <= 3.05 and 5.45 <= mid["end"] <= 6.05 and 4.1 < mid["length"] < 4.4
    assert abs(r["duration"] - (9 - (mid["end"] - mid["start"]) + mid["length"])) < 0.15
    got = sv._pcm(out)

    def freq(t):
        w = got[int(t * RATE):int((t + 0.5) * RATE)].astype(float)
        return np.argmax(np.abs(np.fft.rfft(w))) * 2, sv._rms(got[int(t * RATE):int((t + 0.5) * RATE)])
    assert abs(freq(1)[0] - 300) < 10 and abs(freq(mid["at"] + 2)[0] - 1100) < 10 and abs(freq(mid["at"] + mid["length"] + 1.2)[0] - 700) < 10
    assert abs(freq(mid["at"] + 2)[1] - freq(1)[1]) < 0.04  # kerasnya disamakan
    pix = [f[32, 32].argmax() for f in sv._frames(out, 64, 64, 25)]  # BGR
    assert pix[25] == 2 and pix[int((mid["at"] + 2) * 25)] == 1 and pix[int((mid["at"] + mid["length"] + 1.2) * 25)] == 0
    # Kalimat dipotong
    r = sv.revise(src, out, tmp_path, [{"line": 1, "action": "cut", "start": 3, "end": 6, "exact": True}])
    assert abs(r["duration"] - 6) < 0.15
