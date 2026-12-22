"""Video avatar papan Pembahasan (docs/65): unggah ke S3, proses worker, tinjauan admin, dan hanya yang approved ke siswa."""
import shutil
import subprocess
import uuid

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


@pytest.fixture
def worker(monkeypatch):
    """Worker tiruan: mencatat kiriman tugas."""
    s = get_settings()
    for k, v in {"ai_worker_url": "http://worker", "ai_worker_token": SecretStr("t" * 40), "ai_worker_callback_token": SecretStr(CB)}.items():
        monkeypatch.setattr(s, k, v)
    jobs = []
    real = httpx.post

    def post(url, **kw):
        if url.startswith("http://worker"):
            jobs.append(kw["json"])
            return httpx.Response(202, json={})
        return real(url, **kw)
    monkeypatch.setattr(httpx, "post", post)
    return jobs


def _upload(client, key, lang="ja"):
    form = client.post("/api/v1/uploads/presign", json={"scope": "media", "filename": "解説.mp4", "size_bytes": len(MP4)}).json()
    assert _browser_upload(form, "a.mp4", MP4).status_code < 300
    return client.post(ADMIN, json={"key": key, "lang": lang, "pathname": form["key"], "filename": "解説.mp4"})


def _process(client, job, segments=SEGMENTS, keyed=True):
    start = client.post(f"{INTERNAL}/{job['job_id']}/start", json={"run": job["run"]}, headers=W)
    assert start.status_code == 200, start.text
    info = start.json()
    assert httpx.get(info["url"]).content == MP4 and "～たい" in info["prompt"]
    assert _browser_upload(info["upload"], "figure.mp4", MP4 + b"hasil").status_code < 300
    return client.post(f"{INTERNAL}/{job['job_id']}/done", headers=W, json={
        "run": job["run"], "width": 570, "height": 960, "duration": 89.6, "keyed": keyed, "segments": segments})


def test_upload_process_review_approve_student(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    r = _upload(client, key)
    assert r.status_code == 202, r.text
    x = r.json()
    assert x["status"] == "processing" and worker == [{"job_id": x["id"], "run": 1}]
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

    version = client.get("/api/v1/study/explainers/version", params={"key": key}).json()["version"]
    login = {"email": "siswa@example.com", "password": "Password123"}
    register(client, email=login["email"])
    client.post("/api/v1/auth/login", json=login)
    assert client.get(STUDENT, params={"key": key}).json() == []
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
    assert httpx.get(client.get(f"{STUDENT}/{x['id']}/url").json()["url"]).content == MP4 + b"hasil"
    assert client.get("/api/v1/study/explainers/version", params={"key": key}).json()["version"] != version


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
    assert [c["text"] for c in x["captions"]] == [s for t in lines for s in video_board.sentences(t)]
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
