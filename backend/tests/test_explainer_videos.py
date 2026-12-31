"""Video avatar papan Pembahasan (docs/65): unggah ke S3, proses worker, tinjauan admin, dan hanya yang approved ke siswa."""
import shutil
import subprocess
import uuid
from pathlib import Path
from urllib.parse import unquote

import httpx
import pytest
from pydantic import SecretStr

from app.core.config import get_settings
from app.models import ExplainerVideo, User
from app.schemas.explainer_video import DoneIn
from app.services import explainer_video as svc
from app.services import video_board
from app.services.explainer_frame import OPENING, framed
from app.services.storage import get_storage
from tests.conftest import register, register_admin
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import _browser_upload, _keys, s3, s3_server  # noqa: F401

ADMIN = "/api/v1/admin/explainer-videos"
STUDENT = "/api/v1/study/explainers/videos"
INTERNAL = "/api/v1/internal/explainer-videos"
MP4 = b"\x00\x00\x00\x20ftypisom" + b"\x00" * 3000
CB = "c" * 40
W = {"Authorization": f"Bearer {CB}"}
# Hasil dengar mesin dari video contoh user (HeyGen, ～にほかならない)
HEARD = [
    (0.5, 3.4, "皆さん、こんにちは。マナビ先生です。"), (3.9, 6.0, "今日も一緒に日本語を勉強しましょう。"), (6.7, 10.3, "今日の文法は、「～にほかならない。」です。"),
    (11.1, 12.3, "接続は二つあります。"), (22.6, 23.8, "一つ目の例文です。"), (24.6, 28.0, "彼が成功したのは、努力の結果にほかならない。"),
    (35.6, 36.8, "2つ目の例文です。"), (37.6, 41.2, "親が子供を叱るのは、愛情があるからに他ならない。"), (48.2, 49.3, "重要なポイントです。"),
    (50.0, 57.1, "この文型は、本質や本当の原因を強調します。"), (57.1, 62.8, "意味や程度を軽く見る 何々に過ぎないと混同しないよう注意してください。"),
    (63.4, 64.1, "まとめです。"), (64.6, 68.0, "意味、まさにそれだ。"), (80.1, 82.3, "みなさん、今日の授業はここまでです。"), (86.3, 89.3, "今日もありがとうございました お疲れさまでした"),
]
SEGMENTS = [{"start": a, "end": b, "text": t} for a, b, t in HEARD]
SOURCE = {"examples": [{"ja": "彼が成功したのは、努力の結果にほかならない。"}, {"ja": "親が子どもを叱るのは、愛情があるからにほかならない。"}],
          "similar": [{"pattern": "～にすぎない"}], "questions": []}


def test_board_follows_spoken_cues():
    scenes, captions, scripted = video_board.build(SOURCE, SEGMENTS, [], "ja")
    assert scripted is None and [c["text"] for c in captions] == [t for _, _, t in HEARD] and len(captions) == len(SEGMENTS)
    assert [(s["kind"], s["ref"], s["start"]) for s in scenes] == [
        ("opening", None, 0.0), ("intro", None, 6.7), ("pattern", None, 11.1), ("example", 1, 22.6), ("example", 2, 35.6),
        ("points", None, 48.2), ("compare", 1, 57.1), ("summary", None, 63.4), ("closing", None, 80.1)]


def test_board_uses_script_when_video_reads_it():
    say = ["今日の文法は「～にほかならない」です。接続は二つあります。", "一つ目の例文です。彼が成功したのは、努力の結果にほかならない。", "まとめです。意味、まさにそれだ。"]
    script = svc._parts(framed([{"kind": k, "ref": r, "points": [], "order": [], "focus_option": None, "say": {"ja": t}} for (k, r), t in
                                zip([("pattern", None), ("example", 1), ("summary", None)], say, strict=True)]), "ja")
    scenes, captions, scripted = video_board.build(SOURCE, SEGMENTS, [script], "ja")
    assert scripted == script
    assert [(s["kind"], round(s["start"])) for s in scenes] == [("opening", 0), ("pattern", 7), ("example", 23), ("summary", 63), ("closing", 80)]
    assert "彼が成功したのは、努力の結果にほかならない。" in [c["text"] for c in captions]
    # Naskah lain tidak dipaksakan
    other = [{"kind": "intro", "ref": None, "text": "動物園へ行って、象とキリンを見ました。とても楽しい一日でした。"}]
    assert video_board.build(SOURCE, SEGMENTS, [other], "ja")[2] is None


def test_board_text_is_compared_with_speech():
    """Ucapan avatar dan papan harus sama (user 2026-12-22). Ejaan kanji yang berbeda tidak dihitung salah."""
    scenes, captions, _ = video_board.build(SOURCE, SEGMENTS, [], "ja")
    assert all(m["score"] == 100 for m in video_board.compare(scenes, captions, SEGMENTS, "ja"))
    at = next(i for i, s in enumerate(scenes) if s["kind"] == "example" and s["ref"] == 2)
    swap = [{**c, "text": {37.6: "親が子どもを叱るのは、愛情があるからにほかならない。", 64.6: "とても楽しい一日でした。"}.get(c["start"], c["text"])} for c in captions]
    got = video_board.compare(scenes, swap, SEGMENTS, "ja")
    assert got[at]["score"] >= 90
    assert next(m for m, s in zip(got, scenes, strict=True) if s["kind"] == "summary")["score"] < 60
    # Kalimat yang diucapkan tetapi tidak ditulis di papan juga ketahuan
    assert video_board.compare(scenes, [c for c in captions if c["start"] != 37.6], SEGMENTS, "ja")[at]["score"] < 75


class Jobs(list):
    """Kiriman video. Kiriman pembacaan gestur (docs/83) dicatat terpisah."""
    gestures: list


@pytest.fixture
def worker(monkeypatch):
    """Worker tiruan: mencatat kiriman tugas."""
    s = get_settings()
    for k, v in {"ai_worker_url": "http://worker", "ai_worker_token": SecretStr("t" * 40), "ai_worker_callback_token": SecretStr(CB)}.items():
        monkeypatch.setattr(s, k, v)
    jobs = Jobs()
    jobs.gestures = []
    real = httpx.post

    def post(url, **kw):
        if url.startswith("http://worker"):
            (jobs.gestures if url.endswith("/v1/gestures") else jobs).append(kw["json"])
            return httpx.Response(202, json={})
        return real(url, **kw)
    monkeypatch.setattr(httpx, "post", post)
    return jobs


def _upload(client, key, lang="ja", **extra):
    form = client.post("/api/v1/uploads/presign", json={"scope": "media", "filename": "解説.mp4", "size_bytes": len(MP4)}).json()
    assert _browser_upload(form, "a.mp4", MP4).status_code < 300
    return client.post(ADMIN, json={"key": key, "lang": lang, "pathname": form["key"], "filename": "解説.mp4", **extra})


def _process(client, job, segments=SEGMENTS, keyed=True, look=svc.LOOK):
    start = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W)
    assert start.status_code == 200, start.text
    info = start.json()
    assert httpx.get(info["url"]).content == MP4 and "～たい" in info["prompt"]
    assert _browser_upload(info["upload"], "figure.mp4", MP4 + b"hasil").status_code < 300
    return client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={
        "run": job["run"], "width": 570, "height": 960, "duration": 89.6, "keyed": keyed, "segments": segments, "look": look})


def test_upload_process_review_approve_student(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    r = _upload(client, key)
    assert r.status_code == 202, r.text
    x = r.json()
    assert x["status"] == "processing" and worker == [{"job_id": x["id"], "run": 1, "low": False}] and x["ahead"] == 0
    # Tidak ikut menjadi Learning Material atau berkas Media Library
    assert client.get("/api/v1/media/assets").json() == []
    assert client.post(f"{INTERNAL}/{x['id']}/start", json={"run": 1}).status_code == 401
    assert client.post(f"{INTERNAL}/{x['id']}/progress", json={"run": 1, "progress": 40}, headers=W).status_code == 200
    assert client.get(f"{ADMIN}/{x['id']}").json()["progress"] == 40
    assert _process(client, worker[0]).status_code == 200
    assert _process_stale(client, x["id"]) == 409
    x = client.get(f"{ADMIN}/{x['id']}").json()
    assert x["status"] == "review" and x["scenes"][0]["kind"] == "opening" and x["captions"][0]["tokens"], x
    assert not [i for i in x["issues"] if i["level"] == "error"]
    row = client.get(ADMIN).json()[0]  # level untuk folder daftar video (docs/96)
    assert row["level"] == x["source"]["level"] and row["level"].startswith("N"), row

    version = client.get("/api/v1/study/explainers/version", params={"key": key}).json()["version"]
    login = {"email": "siswa@example.com", "password": "Password123"}
    register(client, email=login["email"])
    client.post("/api/v1/auth/login", json=login)
    assert client.get(STUDENT, params={"key": key}).json() == []
    watchable = lambda kind="grammar": client.get("/api/v1/study/explainers/watchable", params={"kind": kind})  # noqa: E731
    assert watchable().json() == {"videos": [], "boards": []}  # belum disetujui = tidak ditawarkan saat kelas dibuka
    assert client.get(f"{STUDENT}/{x['id']}/url").status_code == 404
    for call in (client.get(ADMIN), client.post(f"{ADMIN}/{x['id']}/approve"), client.delete(f"{ADMIN}/{x['id']}")):
        assert call.status_code == 403

    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert all(m["score"] == 100 for m in x["match"])
    # Teks papan yang berbeda dari ucapan avatar tidak bisa tayang sebelum diperiksa
    other = [{**c, "text": "とても楽しい一日でした。"} if i == 2 else c for i, c in enumerate(x["captions"])]
    r = client.patch(f"{ADMIN}/{x['id']}", json={"scenes": x["scenes"], "captions": other, "publish": True})
    assert r.status_code == 409 and "cocok dengan ucapan" in r.json()["error"]["message"]
    bad = [{**x["scenes"][0], "start": 0}, {**x["scenes"][1], "kind": "question", "ref": 9}]
    r = client.patch(f"{ADMIN}/{x['id']}", json={"scenes": bad, "captions": x["captions"], "publish": True})
    assert r.status_code == 409 and "Papan 2" in r.json()["error"]["message"]
    assert client.get(f"{ADMIN}/{x['id']}").json()["scenes"] == x["scenes"]
    r = client.patch(f"{ADMIN}/{x['id']}", json={"scenes": x["scenes"], "captions": [{**x["captions"][0], "text": "皆さん — こんにちは。マナビ先生です。"}, *x["captions"][1:]], "publish": True})
    assert r.json()["status"] == "approved" and r.json()["captions"][0]["text"] == "皆さん, こんにちは。マナビ先生です。"

    client.post("/api/v1/auth/login", json=login)
    got = client.get(STUDENT, params={"key": [key, "kanji:日"]}).json()
    assert [(g["id"], g["lang"], g["keyed"]) for g in got] == [(x["id"], "ja", True)] and "filename" not in got[0]
    assert watchable().json() == {"videos": [key], "boards": []} and watchable("kanji").json()["videos"] == []
    assert watchable("lain").status_code == 422
    assert httpx.get(client.get(f"{STUDENT}/{x['id']}/url").json()["url"]).content == MP4 + b"hasil"
    assert client.get("/api/v1/study/explainers/version", params={"key": key}).json()["version"] != version


def test_queue_position_and_old_videos_wait(client, db, s3, worker):  # noqa: F811
    """Video baru tidak menunggu perapian video lama, dan halaman menyebut berapa video di depannya (docs/77)."""
    gid, _ = _seed(db)
    register_admin(client)
    a, b = (_upload(client, f"grammar:{gid}", lang).json()["id"] for lang in ("ja", "id"))
    look = lambda i: client.get(f"{ADMIN}/{i}").json()  # noqa: E731
    assert look(a)["ahead"] == 0 and look(b)["ahead"] == 1
    client.post(f"{INTERNAL}/{a}/start", json={"run": 1}, headers=W)
    assert (look(a)["ahead"], look(a)["progress"]) == (None, 1) and look(b)["ahead"] == 1
    assert _process(client, worker[0]).status_code == 200
    assert look(b)["ahead"] == 0
    db.get(ExplainerVideo, uuid.UUID(a)).look = 0
    db.commit()
    client.get(ADMIN)
    assert worker[-1] == {"job_id": a, "run": 2, "low": True} and look(b)["ahead"] == 0


def test_one_script_for_avatar_and_board(client, db, s3, worker):  # noqa: F811
    """Naskah per bagian ditulis sekali, dibacakan avatar, dan kalimat yang sama tampil di papan."""
    gid, _ = _seed(db)
    register_admin(client)
    target = {"key": f"grammar:{gid}", "lang": "ja"}
    d = client.post(f"{ADMIN}/draft", json=target).json()
    assert d["status"] == "draft" and d["script"][0]["kind"] == "opening" and "マナビ先生" in d["script"][0]["text"] and d["script"][-1]["kind"] == "closing"
    lines = ["今日の文法は、「～にほかならない」です。", "接続は二つあります。", "一つ目の例文です。彼が成功したのは、努力の結果にほかならない。", "まとめです。意味、まさにそれだ。"]
    parts = [{"kind": k, "ref": r, "text": t} for k, r, t in zip(["intro", "pattern", "example", "summary"], [None, None, 1, None], lines, strict=True)]
    parts.append({"kind": "points", "text": "この一文は動画の中では読まれていません。"})
    assert client.put(f"{ADMIN}/{d['id']}/script", json={"parts": parts}).status_code == 200
    assert client.post(f"{ADMIN}/draft", json=target).json()["id"] == d["id"]
    x = _upload(client, target["key"]).json()
    assert x["id"] == d["id"] and x["status"] == "processing"
    _process(client, worker[0])
    x = client.get(f"{ADMIN}/{d['id']}").json()
    assert [s["kind"] for s in x["scenes"]] == ["intro", "pattern", "example", "summary"]
    said = [c["text"] for c in x["captions"]]
    assert [t for t in said if t in {s for line in lines for s in video_board.sentences(line)}] == [s for t in lines for s in video_board.sentences(t)]
    assert {"重要なポイントです。", "みなさん、今日の授業はここまでです。"} <= set(said)  # diucapkan di luar naskah, tetap ditulis di papan
    assert any("tidak terdengar di video" in i["message"] and "読まれていません" in i["message"] for i in x["issues"])
    assert client.put(f"{ADMIN}/{d['id']}/script", json={"parts": parts}).status_code == 409
    # Bagian yang diucapkan tetapi tidak ada di naskah harus diperiksa dulu
    assert client.post(f"{ADMIN}/{d['id']}/approve").status_code == 409
    ok = [{**s, "checked": True} for s in x["scenes"]]
    assert client.patch(f"{ADMIN}/{d['id']}", json={"scenes": ok, "captions": x["captions"], "publish": True}).json()["status"] == "approved"


def test_unrecorded_script_uses_current_greeting(client, db, s3, worker):  # noqa: F811
    """Naskah yang dibuat sebelum salam diubah tidak lagi menyuruh avatar membaca salam lama."""
    gid, _ = _seed(db)
    register_admin(client)
    target = {"key": f"grammar:{gid}", "lang": "ja"}
    d = client.post(f"{ADMIN}/draft", json=target).json()
    old = "皆さん、こんにちは！マナビ先生です。今日もマナビ日本語スクールへようこそ。"
    parts = [{"kind": p["kind"], "ref": p["ref"], "text": old if p["kind"] == "opening" else p["text"] or "まとめです。"} for p in d["script"]]
    assert client.put(f"{ADMIN}/{d['id']}/script", json={"parts": parts}).json()["script"][0]["text"] == OPENING["ja"]
    assert client.post(f"{ADMIN}/draft", json=target).json()["script"][0]["text"] == OPENING["ja"]


def _process_stale(client, vid):
    return client.post(f"{INTERNAL}/{vid}/progress", json={"run": 1, "progress": 5}, headers=W).status_code


def test_second_video_replaces_first_and_delete_removes_files(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    ids = []
    for _ in range(2):
        ids.append(_upload(client, key).json()["id"])
        _process(client, worker[-1])
        assert client.post(f"{ADMIN}/{ids[-1]}/approve").json()["status"] == "approved"
    assert [v["id"] for v in client.get(STUDENT, params={"key": key}).json()] == [ids[1]]
    assert len(_keys(s3)) == 4
    for i in ids:
        assert client.delete(f"{ADMIN}/{i}").status_code == 204
    assert _keys(s3) == []


def test_failed_retry_and_silent_worker(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    client.post(f"{INTERNAL}/{vid}/failed", json={"run": 1, "message": "Video ini tidak bersuara"}, headers=W)
    x = client.get(f"{ADMIN}/{vid}").json()
    assert x["status"] == "failed" and x["error"] == "Video ini tidak bersuara"
    assert client.post(f"{ADMIN}/{vid}/retry").json()["status"] == "processing" and worker[-1]["run"] == 2
    client.get(f"{ADMIN}/{vid}")
    assert len(worker) == 2  # masih segar, tidak dikirim ulang
    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    row.seen_at = svc._now() - svc.WAITING - svc.RETRY
    db.commit()
    client.get(ADMIN)
    assert worker[-1]["run"] == 3
    assert client.post(f"{INTERNAL}/{vid}/start", json={"run": 2}, headers=W).status_code == 409


def test_only_video_files(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    r = client.post(ADMIN, json={"key": f"grammar:{gid}", "lang": "ja", "pathname": "media/x/a.mp3", "filename": "a.mp3"})
    assert r.status_code == 415
    r = client.post(ADMIN, json={"key": f"grammar:{gid}", "lang": "ja", "pathname": "media/orang-lain/a.mp4", "filename": "a.mp4"})
    assert r.status_code == 403 and worker == []


def test_white_background_removed_but_white_shirt_kept(tmp_path):
    """Orang tiruan: badan gelap dengan kemeja putih di atas latar putih."""
    cv2 = pytest.importorskip("cv2")
    if not shutil.which("ffmpeg"):
        pytest.skip("ffmpeg tidak terpasang")
    import numpy as np

    from app.worker import sensei_video as sv
    f = np.full((640, 360, 3), 254, np.uint8)
    cv2.circle(f, (180, 170), 80, (120, 160, 200), -1)
    cv2.rectangle(f, (60, 260), (300, 640), (60, 30, 25), -1)
    cv2.rectangle(f, (150, 260), (210, 640), (244, 240, 238), -1)  # kemeja, dikelilingi jas
    cv2.rectangle(f, (150, 245), (210, 262), (120, 160, 200), -1)  # leher
    src, out = tmp_path / "a.mp4", tmp_path / "b.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "360x640", "-r", "25", "-i", "-", "-f", "lavfi",
                    "-i", "sine=duration=2", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-c:a", "aac", str(src)],
                   input=f.tobytes() * 50, check=True)
    info = sv.convert(src, out)
    assert info["keyed"] and info["width"] < 270 and 540 < info["height"] <= 560  # dipotong ke badan
    frame = next(sv._frames(out, info["width"], info["height"] * 2, 25))
    mask = frame[info["height"]:, :, 1]
    w, h = info["width"], info["height"]
    assert mask[h // 2 + 100, w // 2] > 240 and mask[20, 5] < 12  # kemeja utuh, latar hilang
    # Latar ramai tidak dipotong
    noisy = (np.random.default_rng(1).integers(0, 255, (640, 360, 3))).astype(np.uint8)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "360x640", "-r", "25", "-i", "-", "-f", "lavfi",
                    "-i", "sine=duration=1", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-c:a", "aac", str(src)],
                   input=noisy.tobytes() * 25, check=True)
    assert sv.convert(src, out)["keyed"] is False


def test_video_alone_is_enough_and_fills_the_lesson(client, db, mock_ai):  # noqa: F811
    """User 2026-12-23: cukup nama pola dan video HeyGen. Smartboard dan materi terisi dari ucapannya."""
    register_admin(client)
    r = client.post("/api/v1/admin/explainers/patterns", json={"program": "jlpt", "jlpt_level": 4, "pattern": "～てもいいですか", "from_video": True})
    assert r.status_code == 200, r.text
    key, gid = r.json()["key"], r.json()["item"]["id"]
    up = client.post(f"{ADMIN}/upload", data={"key": key, "lang": "id"}, files={"file": ("izin てもいいですか.mp4", MP4, "video/mp4")})
    assert up.status_code == 202 and up.json()["material"] == "empty", up.text
    vid = up.json()["id"]
    heard = ["Halo semuanya, saya Manabi Sensei.", "Hari ini kita belajar pola てもいいですか.", "Artinya bolehkah saya.", "Contoh pertama.",
             "ここで写真を撮ってもいいですか.", "Contoh kedua.", "入ってもいいですか.", "Kesimpulannya, pakai pola ini untuk meminta izin."]
    x = db.get(ExplainerVideo, uuid.UUID(vid))
    get_storage("local").put_at(svc.result_key(x), b"video", "video/mp4")
    svc.finish(db, x, DoneIn(run=1, segments=[{"start": i * 4, "end": i * 4 + 3, "text": t} for i, t in enumerate(heard)], duration=33, width=100, height=100, keyed=True))
    db.commit()
    out = client.get(f"{ADMIN}/{vid}").json()
    assert out["status"] == "review" and [c["text"] for c in out["captions"]] == heard
    assert not [i for i in out["issues"] if i["level"] == "error"], out["issues"]
    out = client.post(f"{ADMIN}/{vid}/material").json()
    assert out["material"] == "auto" and out["source"]["meaning"]["id"] and not out["stale"]

    register(client, email="siswa2@example.com")
    student = lambda: client.post("/api/v1/auth/login", json={"email": "siswa2@example.com", "password": "Password123"})  # noqa: E731
    student()
    assert client.get("/api/v1/grammar?level=4").json() == [] and client.get(f"/api/v1/grammar/{gid}").status_code == 404
    db.expire_all()
    admin = db.get(User, x.created_by)
    svc.approve(db, admin, x.id)
    db.commit()
    assert [g["id"] for g in client.get("/api/v1/grammar?level=4").json()] == [gid]
    assert [c["text"] for c in client.get(f"{STUDENT}?key={key}").json()[0]["captions"]] == heard  # isi Smartboard


MIXED = [{"start": 0.0, "end": 4.0, "text": "皆さん、こんにちは。マナビ先生です。今日も一緒に日本語を勉強していきましょう。"},
         {"start": 4.6, "end": 8.7, "text": "Hari ini kita akan belajar pola kalimat 「～たい」 dalam bahasa Jepang."},
         {"start": 9.2, "end": 13.5, "text": "Artinya ingin melakukan sesuatu, dan hanya dipakai untuk diri sendiri."},
         {"start": 18.6, "end": 19.5, "text": "Contoh pertama."},
         {"start": 20.1, "end": 21.4, "text": "日本へ行きたいです。"},
         {"start": 21.9, "end": 23.6, "text": "Artinya, saya ingin pergi ke Jepang."},
         {"start": 88.0, "end": 91.0, "text": "今日は最後まで、最後までよく、頑張りましたね。"},
         {"start": 91.4, "end": 95.0, "text": "また次の、次の授業、授業で会いましょう。"}]


def test_board_keeps_both_languages():
    src = {"examples": [{"ja": "日本へ行きたいです。"}], "similar": [], "questions": []}
    # Kerangka naskah bawaan hanya berisi salam dan judul. Dulu papan memakai itu dan membuang seluruh penjelasan Indonesia.
    script = [{"kind": k, "text": t} for k, t in (("opening", "皆さん、こんにちは！マナビ先生です！今日も一緒に日本語を勉強していきましょう。"),
                                                  ("intro", "今日のテーマは「～たい」です。"), ("closing", "今日は最後までよく頑張りましたね！また次の授業で会いましょう！"))]
    scenes, captions, used = video_board.build(src, MIXED, [script], "ja")
    assert used is None and [c["text"] for c in captions] == [m["text"] for m in MIXED]
    assert [s["kind"] for s in scenes] == ["opening", "intro", "pattern", "example", "closing"]
    assert all(m["score"] >= 95 for m in video_board.compare(scenes, captions, MIXED, "ja"))


def test_listen_writes_each_language_as_spoken(tmp_path, monkeypatch):
    """Tiap ucapan ditulis dalam bahasanya sendiri, dan kata Jepang yang salah dengar di tengah kalimat diperbaiki."""
    np = pytest.importorskip("numpy")
    pytest.importorskip("cv2")
    from app.worker import audio as au
    from app.worker import sensei_video as sv
    from app.worker.asr import LanguageGuess, RawSegment
    rate = sv.LISTEN_RATE
    # Nilai sampel menandai bahasanya: 0.1 = Indonesia, 0.2 = Jepang
    sound = np.concatenate([np.full(2 * rate, 0.2, np.float32), np.zeros(rate, np.float32), np.full(int(1.6 * rate), 0.1, np.float32), np.full(rate, 0.2, np.float32)])

    class Engine:
        def speech(self, a):
            return [(0, 2 * rate), (3 * rate, len(a))]

        def detect_language(self, a, short=False):
            ja = float((np.abs(a - 0.2) < 0.01).mean() / max(1e-6, (a > 0).mean()))
            return LanguageGuess("ja" if ja > 0.5 else "id", max(ja, 1 - ja), {"ja": ja, "id": 1 - ja, "en": 0.0})

        def transcribe(self, a, lang, should_stop=None, prompt=None):
            if lang == "id":
                words = [("Tambahkan", 0.0, 1.4, 0.95), (" moi", 1.7, 2.0, 0.4), (" deska.", 2.0, 2.5, 0.5)]
                return [RawSegment(0, 2.5, "Tambahkan moi deska.", 0.9, -0.3, 0.0, words)]
            text = "こんにちは。" if len(a) > 1.9 * rate else "もういいですか?"
            return [RawSegment(0, len(a) / rate, text, 0.9, -0.3, 0.0, [])]

    monkeypatch.setattr(au, "extract_wav", lambda src, dst: None)
    monkeypatch.setattr(au, "wav_duration", lambda w: len(sound) / rate)
    monkeypatch.setattr(au, "read_window", lambda w, a, b: sound)
    monkeypatch.setattr(sv, "_seams", lambda audio, engine, base: [(0, len(audio), {"ja": 0.97, "id": 0.0} if audio[0] > 0.15 else {"ja": 0.02, "id": 0.96})])
    got = sv.listen(tmp_path / "a.mp4", tmp_path, Engine(), "ja", terms=["てもいいですか"])
    assert [g["text"] for g in got] == ["こんにちは。", "Tambahkan 「もいいですか」."]


def test_short_sentences_are_heard_together():
    """Ucapan sebahasa didengar dalam satu jendela, kembali ke waktunya sendiri, dan yang hilang didengar lagi sendiri."""
    np = pytest.importorskip("numpy")
    pytest.importorskip("cv2")
    from app.worker import sensei_video as sv
    from app.worker.asr import RawSegment
    rate = sv.LISTEN_RATE
    pieces = [(0, 2 * rate, "ja", 0), (3 * rate, 5 * rate, "id", 1), (6 * rate, 8 * rate, "ja", 2), (9 * rate, 10 * rate, None, 3), (11 * rate, 13 * rate, "ja", 4)]
    assert sv._packs(pieces) == [[0, 2, 4]]
    assert all(len(p) * (10 + sv.GAP) < 30 for p in sv._packs([(k * 11 * rate, (k * 11 + 10) * rate, "ja", k) for k in range(5)]))

    class Engine:
        def transcribe(self, a, lang, should_stop=None, prompt=None):
            assert len(a) == round(3 * (2 + sv.GAP) * rate)
            # Satu segmen menyambung dua ucapan pertama, ucapan ketiga tidak terdengar
            yield RawSegment(0.2, 4.4, "はい。どうぞ。", 0.9, -0.3, 0.0, [("はい。", 0.2, 1.0, 0.9), ("どうぞ。", 3.0, 4.4, 0.9)])

    got = sv._together(np.zeros(13 * rate, np.float32), [pieces[i][:2] for i in (0, 2, 4)], Engine(), "ja", None, None)
    assert set(got) == {0, 1}
    assert (got[0][0].text, got[1][0].text) == ("はい。", "どうぞ。")
    assert got[1][0].start == pytest.approx(3.0 - 2 - sv.GAP) and got[1][0].end == pytest.approx(4.4 - 2 - sv.GAP)


def test_old_video_is_refreshed_without_upload(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    vid = _upload(client, key).json()["id"]
    _process(client, worker[-1], look=0)  # worker lama tidak melaporkan versinya
    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    client.post(f"{ADMIN}/{vid}/approve")
    db.refresh(row)
    before = (row.captions, row.scenes, row.video_key)
    client.get(ADMIN)
    db.refresh(row)
    assert row.status == "approved" and row.redo_at and len(worker) == 2
    client.get(ADMIN)
    assert len(worker) == 2  # sedang dikerjakan, tidak dikirim dua kali
    info = client.post(f"{INTERNAL}/{vid}/start", json={"run": worker[-1]["run"]}, headers=W).json()
    assert info["picture_only"] and httpx.get(info["url"]).content == MP4 and set(info["prompts"]) == {"ja", "id"}
    _browser_upload(info["upload"], "figure.mp4", MP4 + b"baru")
    assert client.post(f"{INTERNAL}/{vid}/done", headers=W, json={"run": worker[-1]["run"], "width": 580, "height": 960, "duration": 89.6, "keyed": True,
                                                                  "segments": [], "look": svc.LOOK}).status_code == 200
    db.refresh(row)
    assert row.status == "approved" and row.redo_at is None and row.look == svc.LOOK and row.width == 580
    assert (row.captions, row.scenes) == before[:2] and row.video_key != before[2]
    client.get(ADMIN)
    assert len(worker) == 2


def test_old_video_with_wrong_board_is_heard_again(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    _process(client, worker[-1], MIXED, look=0)
    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    row.captions = [row.captions[0]]  # keadaan video lama: penjelasan Indonesianya tidak tertulis
    db.commit()
    client.get(ADMIN)
    assert client.get(f"{ADMIN}/{vid}").json()["status"] == "processing"
    info = client.post(f"{INTERNAL}/{vid}/start", json={"run": worker[-1]["run"]}, headers=W).json()
    assert info["picture_only"] is False


def test_repeated_closing_is_replaced(client, db, s3, worker, monkeypatch):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    monkeypatch.setattr(svc.speech, "languages", lambda: ["ja", "id"])
    said = []
    monkeypatch.setattr(svc.speech, "render", lambda text, lang, *a, **k: said.append((text, lang)) or b"mp3")
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    form = {"run": worker[-1]["run"], "width": 570, "height": 960, "duration": 96.0, "keyed": True, "segments": MIXED, "look": svc.LOOK}
    info = client.post(f"{INTERNAL}/{vid}/start", json={"run": form["run"]}, headers=W).json()
    _browser_upload(info["upload"], "figure.mp4", MP4)
    client.post(f"{INTERNAL}/{vid}/done", headers=W, json=form)
    auto = next(v for v in client.get(ADMIN).json() if v["id"] != vid)  # terdengar terulang: versi perbaikannya langsung dibuat
    assert auto["fixed"] == 2 and auto["status"] == "processing"
    assert any("terulang" in i["message"] for i in client.get(f"{ADMIN}/{vid}").json()["issues"])
    r = client.post(f"{ADMIN}/{vid}/closing")
    assert r.status_code == 202, r.text
    fixes = r.json()["fixes"]
    assert [f["text"] for f in fixes] == ["今日は最後までよく頑張りましたね！", "また次の授業で会いましょう！"]
    assert [(f["start"], f["end"]) for f in fixes] == [(88.0, 91.4), (91.4, 96.0)]
    assert {lang for _, lang in said} == {"ja"}
    assert client.get(f"{ADMIN}/{vid}").json()["status"] == "review"  # video lama tidak disentuh


def test_only_repeated_closing_is_flagged():
    ja = svc.CLOSING["ja"]
    for good in ("今日は最後までよく頑張りましたね。", "最後までよく頑張りましたね。", "今日もありがとうございました お疲れさまでした", "みなさん、今日の授業はここまでです。"):
        assert not video_board.repeated(good, ja), good
    for bad in ("今日は最後最後まで、よくガン、頑張りましたね。", "また次、次の授業、授業で会いましょう。"):
        assert video_board.repeated(bad, ja), bad


def test_replacement_voice_follows_the_sentence():
    assert svc.voice_lang("ここに座ってもいいですか。", "id") == "ja"
    assert svc.voice_lang("Artinya, bolehkah saya duduk di sini?", "ja") == "id"
    assert svc.voice_lang("Pola 「～てもいいですか」 dipakai untuk meminta izin.", "ja") == "id"
    assert svc.voice_lang("Today we study 「～たい」 together in this lesson.", "en") == "en"


def test_no_white_left_around_the_sensei(tmp_path):
    """Foto Sensei di latar putih bergradasi: sela mikrofon ikut hilang, kemeja yang hampir seputih latar tetap utuh."""
    cv2 = pytest.importorskip("cv2")
    pytest.importorskip("onnxruntime")
    import numpy as np

    from app.worker import sensei_video as sv
    photo = cv2.imread(str(Path(__file__).parents[2] / "frontend/public/brand/manabi-sensei-presenter-v2-597.webp"), cv2.IMREAD_UNCHANGED)
    h, w = 960, 540
    y, x = np.mgrid[0:h, 0:w]
    bg = 255 - (((x / w - 0.5) ** 2 + (y / h - 0.3) ** 2) * 45)[..., None]
    fg, a = np.zeros((h, w, 3)), np.zeros((h, w, 1))
    cut = (597 - w) // 2
    fg[-610:], a[-610:, :, 0] = np.clip(photo[:, cut:cut + w, :3] * 1.03, 0, 255), photo[:, cut:cut + w, 3] / 255
    frame = (bg * (1 - a) + fg * a).astype(np.uint8)
    person = sv._person(frame)
    color = np.median(sv._edge(frame), axis=0)
    assert sv._trusted([frame], [person], np.array([color]))
    _, alpha = sv.matte(frame, sv._surface(sv._fit([frame], [person], color), h, w), person)
    outside, inside = cv2.erode((a[..., 0] < 0.02).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0, cv2.erode((a[..., 0] > 0.98).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    assert (alpha[outside] > 0.1).mean() < 0.0005 and (alpha[inside] < 0.9).mean() < 0.002


def test_old_videos_continue_by_themselves(client, db, s3, worker, monkeypatch):  # noqa: F811
    """Halaman cukup dibuka sekali: selesai satu kelompok, kelompok berikutnya dikirim sendiri sampai habis (docs/87)."""
    gid, _ = _seed(db)
    register_admin(client)
    ids = []
    for _ in range(5):
        ids.append(_upload(client, f"grammar:{gid}").json()["id"])
        _process(client, worker[-1])
    db.query(ExplainerVideo).update({"look": svc.LOOK - 1})
    db.commit()
    sent = len(worker)
    client.get(ADMIN)
    assert len(worker) == sent + 3
    done = sent
    while done < len(worker):
        job = worker[done]
        done += 1
        r = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W).json()
        _browser_upload(r["upload"], "figure.mp4", MP4)
        assert client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={"run": job["run"], "width": 580, "height": 960, "duration": 89.6,
                                                                                 "keyed": True, "segments": [], "look": svc.LOOK}).status_code == 200
    db.expire_all()
    assert done == sent + 5 and all(db.get(ExplainerVideo, svc.uuid.UUID(i)).look == svc.LOOK for i in ids)


def _sensei(cv2, np, w, h):
    """Foto Sensei resmi di kanvas w x h: (warna, topeng)."""
    photo = cv2.imread(str(Path(__file__).parents[2] / "frontend/public/brand/manabi-sensei-presenter-v2-597.webp"), cv2.IMREAD_UNCHANGED)
    fg, a = np.zeros((h, w, 3)), np.zeros((h, w, 1))
    cut = (597 - w) // 2
    fg[-610:], a[-610:, :, 0] = photo[:, cut:cut + w, :3], photo[:, cut:cut + w, 3] / 255
    return fg, a


def test_only_real_bars_are_cut(monkeypatch):
    """Pita hitam di atas dan bawah bidang putih dipotong. Ruang di atas kepala pada video berlatar polos tidak."""
    pytest.importorskip("cv2")
    from types import SimpleNamespace

    import numpy as np

    from app.worker import sensei_video as sv
    info = {"width": 100, "height": 400, "duration": 10.0, "crop": None}

    def cut(frame):
        monkeypatch.setattr(sv.subprocess, "run", lambda *_a, **_k: SimpleNamespace(stdout=frame.tobytes()))
        return sv.panel(Path("a.mp4"), info)["crop"]
    bars = np.zeros((400, 100, 3), np.uint8)
    bars[80:320] = 253
    bars[76:80] = bars[320:324] = 9  # riak kompresi di tepi pita
    bars[150:320, 30:70] = 40
    x, y, w, h = cut(bars)
    assert (x, w) == (0, 100) and 80 <= y <= 84 and 316 <= y + h <= 320
    for color in (0, 253):
        plain = np.full((400, 100, 3), color, np.uint8)
        plain[150:, 30:70] = 120
        assert cut(plain) is None


def test_white_panel_between_black_bars_is_removed(tmp_path):
    """～てもいいですか (user 2026-12-23): bidang putih diapit pita hitam dulu dibaca berlatar hitam, jadi putihnya tertinggal."""
    cv2 = pytest.importorskip("cv2")
    pytest.importorskip("onnxruntime")
    if not shutil.which("ffmpeg"):
        pytest.skip("butuh ffmpeg")
    import numpy as np

    from app.worker import sensei_video as sv
    w, h = 540, 700
    fg, a = _sensei(cv2, np, w, h)
    full = np.zeros((960, w, 3), np.uint8)
    full[180:880] = (253 * (1 - a) + fg * a).astype(np.uint8)
    cv2.imwrite(str(tmp_path / "f.png"), full)
    src, out = tmp_path / "in.mp4", tmp_path / "out.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-loop", "1", "-i", str(tmp_path / "f.png"), "-f", "lavfi", "-i", "sine=300", "-t", "2", "-r", "10",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", str(src)], check=True)
    info = sv.panel(src, sv.probe(src))
    assert info["crop"] and 176 <= info["crop"][1] <= 188 and 684 <= info["height"] <= 700
    done = sv.convert(src, out)
    assert done["keyed"]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", str(out), "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                         check=True, capture_output=True).stdout
    img = np.frombuffer(raw, np.uint8).reshape(done["height"] * 2, done["width"], 3)
    rgb, mask = img[:done["height"]], img[done["height"]:, :, 0]
    assert 0.25 < (mask > 128).mean() < 0.85
    assert (mask[:6] > 30).mean() < 0.01 and (mask[-10:].mean(axis=1) > 60).all()  # atas kosong, badan sampai ke tepi bawah
    left = (mask > 128) & (rgb.min(axis=2) > 245)
    assert left[: done["height"] // 3].mean() < 0.002  # tidak ada putih di sekitar kepala


def test_black_background_keeps_dark_hair_and_suit():
    """Latar hitam HeyGen benar-benar nol. Rambut dan jas gelap utuh, celah di antara mikrofon dan pipi tetap terbuka."""
    cv2 = pytest.importorskip("cv2")
    pytest.importorskip("onnxruntime")
    import numpy as np

    from app.worker import sensei_video as sv
    w, h = 540, 960
    fg, a = _sensei(cv2, np, w, h)
    frame = (fg * a).astype(np.uint8)
    _, alpha = sv.matte(frame, np.zeros((h, w, 3), np.float32), sv._person(frame))
    outside = cv2.erode((a[..., 0] < 0.02).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    inside = cv2.erode((a[..., 0] > 0.98).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    assert (alpha[outside] > 0.1).mean() < 0.001 and (alpha[inside] < 0.9).mean() < 0.002
    # Hitam pekat di dalam rambut dan mulut bukan celah headset, walau sama hitamnya dengan latar
    ys, xs = np.nonzero(inside)
    cy, cx = int(ys.min()) + 130, int(np.median(xs[ys < ys.min() + 200]))
    for y in (cy - 80, cy):
        cv2.ellipse(frame, (cx, y), (16, 7), 0, 0, 360, (0, 0, 0), -1)
    _, alpha = sv.matte(frame, np.zeros((h, w, 3), np.float32), None)
    assert (alpha[cy - 84:cy + 5, cx - 12:cx + 12] > 0.9).all()


def test_no_green_left_on_a_blurred_hand():
    """Latar hijau: tangan yang bergerak cepat terekam buram dan tercampur hijau lebar. Hijaunya tidak boleh tersisa (docs/222)."""
    cv2 = pytest.importorskip("cv2")
    pytest.importorskip("onnxruntime")
    import numpy as np

    from app.worker import sensei_video as sv
    w, h = 540, 960
    fg, a = _sensei(cv2, np, w, h)
    green = np.array([64, 173, 3], np.float32)
    a = cv2.blur(a, (31, 1))  # gerak ke samping: tepi figur melebar
    if a.ndim == 2:
        a = a[..., None]
    frame = (fg * a + green * (1 - a)).astype(np.uint8)
    out, alpha = sv.matte(frame, np.broadcast_to(green, frame.shape).copy(), sv._person(frame))
    o = out.astype(int)
    over = o[..., 1] - np.maximum(o[..., 0], o[..., 2])
    assert ((over > 12) & (alpha > 0.05)).mean() < 0.0005
    inside = cv2.erode((a[..., 0] > 0.98).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    assert (alpha[inside] < 0.9).mean() < 0.002  # badannya tetap utuh
    # Latar putih tidak tersentuh aturan ini
    white = np.full((h, w, 3), 255, np.float32)
    plain = (fg * a + white * (1 - a)).astype(np.uint8)
    back = np.zeros((h, w), np.uint8)
    same, keep = sv._spill(plain, white, back, plain, np.ones((h, w), np.float32))
    assert same is plain and float(keep.min()) == 1.0


def test_background_is_removed_again_after_the_recording_is_deleted(client, db, s3, worker):  # noqa: F811
    """Rekaman asli sudah dihapus user, tinggal versi perbaikannya: latarnya dihapus dari hasil yang ada (docs/87)."""
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    _process(client, worker[-1])
    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    row.look, row.original_key, row.fixes = 2, None, [{"line": 0, "action": "cut", "text": "", "speak": "", "start": 0, "end": 1, "exact": True}]
    db.commit()
    before, text = row.video_key, (row.captions, row.scenes, row.fixes)

    def redo(look, keyed=True):
        client.get(ADMIN)
        run = worker[-1]["run"]
        info = client.post(f"{INTERNAL}/{vid}/start", json={"run": run}, headers=W).json()
        assert info["stacked"] and info["picture_only"] and not info["fixes"] and before in info["url"]
        _browser_upload(info["upload"], "figure.mp4", MP4 + b"bersih")
        assert client.post(f"{INTERNAL}/{vid}/done", headers=W, json={"run": run, "width": 652, "height": 690, "duration": 89.6, "keyed": keyed,
                                                                      "segments": [], "look": look}).status_code == 200
        db.refresh(row)
        return row
    assert redo(svc.LOOK - 1).video_key == before and row.redo_at is None  # worker lama tidak boleh menimpa satu-satunya berkas
    assert redo(svc.LOOK).video_key != before
    assert (row.status, row.look, row.width, row.height, row.redo) == ("review", svc.LOOK, 652, 690, 0)
    assert (row.captions, row.scenes, row.fixes) == text


def test_board_look_and_art():
    """docs/98: tempat, warna, simbol, dan sketsa ikut tersimpan, ucapannya tidak berubah."""
    from types import SimpleNamespace

    from pydantic import ValidationError

    from app.schemas.explainer_video import CaptionIn, VideoPatch
    from app.services import explainer_video as ev
    look = {"x": 40, "y": 12.5, "size": 1.2, "color": "pink", "marks": [{"start": 0, "end": 2, "color": "green"}, {"start": 50, "end": 60, "color": "red"}]}
    pen = {"kind": "pen", "w": 60, "h": 20, "strokes": [[0, 0, 10000, 10000]]}
    caps = [CaptionIn(start=1, end=2, text="写真を撮ってもいいですか。", role="example", look=look),
            CaptionIn(start=1, end=1.5, note=True, role="art", look={"x": 1, "y": 2}, art=pen),
            CaptionIn(start=3, end=4, text="", note=True, role="art")]
    x = SimpleNamespace(source=SOURCE, lang="ja")
    out = ev._captions([c.model_dump() for c in caps], x)
    assert len(out) == 2, "tulisan kosong dibuang, gambar tidak"
    said = next(c for c in out if c["text"])
    assert (said["look"]["x"], said["look"]["color"]) == (40, "pink") and [m["color"] for m in said["look"]["marks"]] == ["green"] and "note" not in said
    art = next(c for c in out if c.get("art"))
    assert art["note"] and art["art"]["strokes"] == pen["strokes"]
    assert ev._captions(out, x) == out, "tidak berubah saat disimpan ulang"
    for bad in ({"color": "#ff0000"}, {"x": -5}):
        with pytest.raises(ValidationError):
            CaptionIn(start=0, end=1, look={**look, **bad})
    heavy = CaptionIn(start=0, end=1, role="art", art={**pen, "strokes": [[1] * 800] * 80})
    with pytest.raises(ValidationError):
        VideoPatch(scenes=[{"kind": "opening", "start": 0}], captions=[heavy])


def test_download_original_or_a_plain_copy_made_by_the_worker(client, db, s3, worker, monkeypatch):  # noqa: F811
    """Rekaman asli langsung diunduh dengan judulnya. Versi perbaikan dibuatkan video biasa dulu (docs/99)."""
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    assert client.get(f"{ADMIN}/{vid}").json()["download"] is True  # sudah bisa sebelum papannya selesai
    _process(client, worker[-1])
    d = client.get(f"{ADMIN}/{vid}/download").json()
    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    got = httpx.get(d["url"])
    assert d["state"] == "ready" and got.content == MP4 and row.original_key in d["url"]
    head = unquote(got.headers["content-disposition"])
    assert head.startswith("attachment") and "～たい" in head and head.endswith("(ja).mp4")

    row.original_key, row.fixes = None, [{"line": 0, "action": "cut", "text": "", "speak": "", "start": 0, "end": 1, "exact": True}]
    db.commit()
    assert client.get(f"{ADMIN}/{vid}/download").json() ["state"] == "making"
    job = worker[-1]
    assert job["job_id"] == vid and job["name"].endswith("-unduh.mp4") and row.video_key in job["url"]
    assert _browser_upload(job["upload"], "video.mp4", MP4 + b"putih").status_code < 300
    d = client.get(f"{ADMIN}/{vid}/download").json()
    assert d["state"] == "ready" and httpx.get(d["url"]).content == MP4 + b"putih"
    assert worker[-1] is job  # tidak dibuat dua kali

    monkeypatch.setattr(httpx, "post", lambda *a, **k: (_ for _ in ()).throw(httpx.ConnectError("mati")))
    row.video_key = row.video_key.replace(".mp4", "x.mp4")
    db.commit()
    assert client.get(f"{ADMIN}/{vid}/download").json()["error"]["code"] == "worker_unavailable"
    row.video_key = row.video_key.replace("x.mp4", ".mp4")
    db.commit()
    assert client.delete(f"{ADMIN}/{vid}").status_code == 204
    assert not [k for k in _keys(s3) if k.startswith("explainer-videos/")]
    register(client, "murid@example.com")
    assert client.get(f"{ADMIN}/{vid}/download").status_code == 403


def test_plain_copy_has_the_sensei_on_white(tmp_path):
    if not shutil.which("ffmpeg"):
        pytest.skip("butuh ffmpeg")
    cv2 = pytest.importorskip("cv2")
    import numpy as np

    from app.worker import sensei_video as sv
    f = np.zeros((400, 160, 3), np.uint8)
    f[:200] = (40, 60, 200)                      # gambar, latar lamanya ikut tersimpan
    cv2.rectangle(f, (40, 260), (120, 400), (255, 255, 255), -1)  # topeng badan
    src, out = tmp_path / "a.mp4", tmp_path / "b.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "160x400", "-r", "24", "-i", "-", "-f", "lavfi", "-i", "sine=duration=2",
                    "-shortest", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-c:v", "libx264", "-c:a", "aac", str(src)],
                   input=f.tobytes() * 48, check=True)
    info = sv.probe(sv.plain(src, out))
    assert (info["width"], info["height"], round(info["fps"])) == (160, 200, 24) and abs(info["duration"] - 2) < 0.15
    img = next(sv._frames(out, 160, 200, 24)).astype(int)
    assert img[20, 20].min() > 248 and np.abs(img[130, 80] - (40, 60, 200)).max() < 16


def test_download_with_the_board_is_drawn_once_and_follows_edits(client, db, s3, worker, monkeypatch):  # noqa: F811
    """Halaman menggambar papannya, worker menyusun videonya. Papan yang berubah dibuatkan video baru (docs/101)."""
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    assert client.get(f"{ADMIN}/{vid}").json()["download_board"] is False
    assert client.get(f"{ADMIN}/{vid}/download-board").status_code == 404
    _process(client, worker[-1])
    assert client.get(f"{ADMIN}/{vid}").json()["download_board"] is True
    ask = lambda look="a": client.get(f"{ADMIN}/{vid}/download-board", params={"look": look})  # noqa: E731
    films = lambda: [k for k in _keys(s3) if "/papan-" in k]  # noqa: E731
    d = ask().json()
    sent = len(worker)
    assert d["state"] == "draw" and _browser_upload(d["upload"], "papan.bin", b"gambar").status_code < 300
    assert ask().json()["state"] == "making" and len(worker) == sent + 1
    job = worker[-1]
    assert job["stacked"] is True and httpx.get(job["pictures"]).content == b"gambar" and httpx.get(job["url"]).content == MP4 + b"hasil"
    assert _browser_upload(job["upload"], "video.mp4", MP4 + b"papan").status_code < 300
    d = ask().json()
    got = httpx.get(d["url"])
    assert d["state"] == "ready" and got.content == MP4 + b"papan" and unquote(got.headers["content-disposition"]).endswith("(ja) papan.mp4")
    assert len(films()) == 1 and films()[0].endswith(".mp4")  # gambarnya tidak disimpan

    row = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    row.captions = [{**c, "text": c["text"] + "。"} for c in row.captions]
    db.commit()
    d = ask().json()
    assert d["state"] == "draw" and ask("b").json()["state"] == "draw"
    _browser_upload(d["upload"], "papan.bin", b"baru")
    monkeypatch.setattr(httpx, "post", lambda *a, **k: httpx.Response(409, json={}))
    assert ask().json()["error"]["code"] == "download_failed" and ask().json()["state"] == "draw"  # digambar lagi
    assert client.delete(f"{ADMIN}/{vid}").status_code == 204 and films() == []


@pytest.mark.parametrize("stacked", [True, False])
def test_board_film_places_the_sensei_and_follows_the_pictures(tmp_path, stacked):
    if not shutil.which("ffmpeg"):
        pytest.skip("butuh ffmpeg")
    cv2 = pytest.importorskip("cv2")
    import json

    import numpy as np

    from app.worker import sensei_film as film
    from app.worker import sensei_video as sv
    from app.worker.audio import AudioError
    f = np.zeros((400 if stacked else 200, 160, 3), np.uint8)
    f[:200] = (40, 60, 200)
    if stacked:
        cv2.rectangle(f, (40, 260), (120, 400), (255, 255, 255), -1)
    src = tmp_path / "a.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"160x{len(f)}", "-r", "10", "-i", "-", "-f", "lavfi", "-i", "sine=duration=3",
                    "-shortest", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-c:v", "libx264", "-c:a", "aac", str(src)],
                   input=f.tobytes() * 30, check=True)
    pages = [cv2.imencode(".jpg", np.full((240, 640, 3), c, np.uint8))[1].tobytes() for c in ((60, 90, 30), (200, 200, 200))]
    box = {"x": 440, "y": 60, "w": 160, "h": 200}
    head = json.dumps({"width": 640, "height": 240, "figure": box, "clip": {**box, "h": 160}, "radius": 0 if stacked else 20,
                       "states": [{"start": t, "size": len(p)} for t, p in zip((0, 1.5), pages, strict=True)]}).encode()
    pics = tmp_path / "p.bin"
    pics.write_bytes(len(head).to_bytes(4, "big") + head + b"".join(pages))
    out = film.build(src, pics, tmp_path / "o.mp4", stacked)
    info = sv.probe(out)
    assert (info["width"], info["height"]) == (640, 240) and abs(info["duration"] - 3) < 0.2
    got = [x.astype(int) for x in sv._frames(out, 640, 240, 10)]
    near = lambda px, want: np.abs(px - want).max() < 16  # noqa: E731
    assert near(got[5][20, 20], (60, 90, 30)) and near(got[25][20, 20], (200, 200, 200))
    assert near(got[5][180, 520], (40, 60, 200)) and near(got[5][62, 442], (60, 90, 30)) and near(got[5][230, 520], (60, 90, 30))
    assert 60 < got[16][20, 20][2] < 195  # muncul halus
    pics.write_bytes(pics.read_bytes()[:-5])
    with pytest.raises(AudioError):
        film.build(src, pics, out, stacked)
