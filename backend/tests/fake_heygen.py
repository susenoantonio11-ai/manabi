"""HeyGen tiruan: menerima panggilan yang dipakai MANABI, memeriksa bentuknya, dan mengingat Idempotency-Key.
Dipakai test dan e2e. Tidak ada saldo yang terpakai.

    python -m tests.fake_heygen 8099     # untuk e2e, hasil = video dasar yang diberi suara baru (butuh ffmpeg)"""
import json
import re
import subprocess
import sys
import tempfile
import threading
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VOICE = "klon-1"
KEY = "NmQ4ZTc0Y2QtZmFrZS1rZXk=-1700000000"


class FakeHeyGen:
    def __init__(self, port: int = 0, mux: bool = False):
        self.assets: dict[str, bytes] = {}
        self.jobs: dict[str, dict] = {}
        self.seen: dict[str, tuple[int, dict]] = {}
        self.calls: list[tuple[str, str]] = []
        self.fail: dict[str, list[tuple[int, dict]]] = {}  # "POST /v3/lipsyncs": balasan yang disela lebih dulu
        self.lose = 0          # permintaan pembuatan yang diterima tetapi balasannya hilang
        self.polls = 1         # berapa kali "running" sebelum selesai
        self.result = "completed"
        self.mux = mux
        self.spoken: list[dict] = []
        self.same: list[str] = []  # naskah yang dibacakan lewat video satu gambar
        self.stability: list[float] = []
        self.left = 12.5
        self.library: list[tuple[dict, dict | None]] = []  # video yang dibuat user di HeyGen sendiri, beserta susunannya
        self.old_clone = False  # klon lama yang hanya bisa memakai Starfish
        fake = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass

            def do_GET(self):
                fake.handle(self, "GET")

            def do_POST(self):
                fake.handle(self, "POST")
        self.server = ThreadingHTTPServer(("127.0.0.1", port), H)
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def send(self, h, status: int, body, mime="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        h.send_response(status)
        h.send_header("Content-Type", mime)
        h.send_header("Content-Length", str(len(data)))
        h.end_headers()
        h.wfile.write(data)

    def handle(self, h, method: str):
        body = h.rfile.read(int(h.headers.get("Content-Length") or 0))
        path = h.path.split("?")[0]
        if path.startswith("/files/"):
            assert "X-Api-Key" not in h.headers, "kunci tidak boleh dikirim ke tautan hasil"
            if path.startswith("/files/suara-"):
                return self.send(h, 200, self.sound(int(path.split("-")[1])), "audio/wav")
            return self.send(h, 200, self.jobs[path.split("/")[2]]["file"], "video/mp4")
        name = f"{method} {re.sub(r'/(lipsyncs|videos)/.+', r'/\1/id', path)}"
        self.calls.append((name, h.headers.get("Idempotency-Key") or ""))
        if h.headers.get("X-Api-Key") != KEY:
            return self.send(h, 401, {"error": {"code": "unauthorized", "message": "Invalid API key"}})
        if self.fail.get(name):
            status, err = self.fail[name].pop(0)
            return self.send(h, status, {"error": err})
        idem = h.headers.get("Idempotency-Key")
        if idem and idem in self.seen:
            return self.send(h, *self.seen[idem])
        status, out = self.reply(name, path, body, h)
        if idem:
            assert re.fullmatch(r"[A-Za-z0-9_:.\-]{1,255}", idem)
            self.seen[idem] = (status, out)
        if name == "POST /v3/lipsyncs" and self.lose:
            self.lose -= 1
            h.close_connection = True
            h.connection.close()
            return None
        return self.send(h, status, out)

    def reply(self, name, path, body, h):
        if name == "GET /v3/users/me":
            return 200, {"data": {"username": "x", "billing_type": "wallet", "wallet": {"currency": "usd", "remaining_balance": self.left}}}
        if name == "POST /v3/pricing/estimate":
            d = json.loads(body)
            assert d["type"] == "POST /v3/lipsyncs" and d["duration_seconds"] > 0
            return 200, {"data": {"cost_unit": "usd", "estimated_cost": d["duration_seconds"] / 60 * {"speed": 0.84, "precision": 1.74}[d["body"]["mode"]]}}
        if name == "GET /v3/models/audio/voices":
            assert "type=private" in h.path
            return 200, {"data": [{"voice_id": VOICE, "name": "Suara klon", "mode": "instant", "language": "en", "status": "ACTIVE", "preview_audio_url": "https://x/p.wav"},
                                  {"voice_id": "v2", "name": "Belum siap", "status": "PENDING"}], "has_more": False}
        if name in ("POST /v3/models/audio/tts", "POST /v3/voices/speech"):
            d = json.loads(body)
            new = name.endswith("tts")
            assert set(d) <= {"voice_id", "text", "language"} | ({"model"} if new else set()) and d["voice_id"] == VOICE and 0 < len(d["text"]) <= 5000
            if new and self.old_clone:
                return 400, {"error": {"code": "voice_expired", "message": "Clone this voice again"}}
            self.spoken.append(d)
            return 200, {"data": {"audio_url": f"{self.url}/files/suara-{len(d['text'])}", "duration": 1.0}}
        if name == "POST /v3/assets":
            assert b'name="file"' in body
            aid = uuid.uuid4().hex
            self.assets[aid] = body.split(b"\r\n\r\n", 1)[1].rsplit(b"\r\n--", 1)[0]
            return 200, {"data": {"asset_id": aid, "url": "https://x", "mime_type": "video/mp4", "size_bytes": len(body)}}
        if name == "POST /v3/lipsyncs":
            d = json.loads(body)
            extra = set(d) - {"video", "audio", "mode", "title", "keep_the_same_format"}
            assert not extra and all(d[k]["type"] == "asset_id" and d[k]["asset_id"] in self.assets for k in ("video", "audio")), d
            jid = uuid.uuid4().hex
            self.jobs[jid] = {"left": self.polls, "body": d, "file": self.render(d)}
            return 200, {"data": {"lipsync_id": jid}}
        if name == "GET /v3/videos":
            return 200, {"data": [v for v, _ in self.library], "has_more": False, "next_token": None}
        if name == "GET /v3/videos/id" and path.endswith("/scenes"):
            scenes = next((s for v, s in self.library if v["id"] == path.split("/")[3]), None)
            return (200, {"data": scenes}) if scenes else (404, {"error": {"code": "not_found", "message": "No scenes"}})
        if name == "GET /v3/avatars/looks":
            assert "ownership=private" in h.path
            return 200, {"data": [{"id": "look-1", "name": "Sensei jas biru", "avatar_type": "digital_twin", "preview_image_url": "https://x/a.png", "supported_api_engines": ["avatar_iv", "heygen-avatar-6", "heygen-avatar-6-turbo"], "status": "completed"},
                                  {"id": "look-2", "name": "Lama", "avatar_type": "digital_twin", "supported_api_engines": ["avatar_iii"], "status": "completed"}], "has_more": False}
        if name == "POST /v3/videos" and json.loads(body)["type"] == "studio":
            d = json.loads(body)
            one, = d["scenes"]
            assert set(one) == {"type", "source", "script", "voice_id", "voice_settings"} and one["type"] == "image" and one["source"]["type"] == "asset_id" and one["source"]["asset_id"] in self.assets and one["voice_id"] == VOICE
            assert one["voice_settings"]["engine_settings"] == {"engine_type": "elevenlabs", "model": "eleven_v4", "stability": 0.5}
            self.same.append(one["script"])
            self.stability.append(one["voice_settings"]["engine_settings"]["stability"])
            self.left -= 0.1
            jid = uuid.uuid4().hex
            self.jobs[jid] = {"left": self.polls, "body": d, "file": self.talk(len(one["script"]))}
            return 200, {"data": {"video_id": jid, "status": "pending"}}
        if name == "POST /v3/videos":
            d = json.loads(body)
            sound = {"script", "voice_id", "voice_settings"} if "script" in d else {"audio_asset_id"}  # HeyGen menolak keduanya sekaligus
            assert set(d) == {"type", "avatar_id", "engine", "motion_prompt", "resolution", "aspect_ratio", "title"} | sound and d["type"] == "avatar", d
            assert d["avatar_id"] == "look-1" and len(d["motion_prompt"]) <= 1200
            if "script" in d:
                assert d["voice_id"] == VOICE and d["script"].strip() and d["voice_settings"] == {"speed": 1, "engine_settings": {"engine_type": "elevenlabs", "model": "eleven_v4", "stability": 0.5}}
            else:
                assert d["audio_asset_id"] in self.assets
            jid = uuid.uuid4().hex
            self.jobs[jid] = {"left": self.polls, "body": d, "file": b"\0\0\0\x18ftypmp42avatar"}
            return 200, {"data": {"video_id": jid, "status": "waiting"}}
        if name in ("GET /v3/lipsyncs/id", "GET /v3/videos/id"):
            jid = path.rsplit("/", 1)[1]
            j = self.jobs[jid]
            if j["left"] > 0:
                j["left"] -= 1
                return 200, {"data": {"id": jid, "status": "running"}}
            if self.result == "failed":
                return 200, {"data": {"id": jid, "status": "failed", "failure_message": "Face not found"}}
            return 200, {"data": {"id": jid, "status": "completed", "video_url": f"{self.url}/files/{jid}"}}
        return 404, {"error": {"code": "not_found", "message": path}}

    @staticmethod
    def talk(n: int) -> bytes:
        """Video satu gambar dengan jalur suara AAC, 0,1 detik per huruf."""
        import io
        from fractions import Fraction

        import av
        import numpy as np
        buf = io.BytesIO()
        with av.open(buf, "w", format="mp4") as f:
            s = f.add_stream("aac", rate=44100, layout="mono")
            tone = (0.2 * np.sin(np.arange(4410 * n) * 0.06)).astype("float32")
            for i in range(0, len(tone), 1024):
                fr = av.AudioFrame.from_ndarray(tone[None, i:i + 1024], format="fltp", layout="mono")
                fr.sample_rate, fr.pts, fr.time_base = 44100, i, Fraction(1, 44100)
                f.mux(s.encode(fr))
            f.mux(s.encode(None))
        return buf.getvalue()

    @staticmethod
    def sound(n: int) -> bytes:
        import io
        import wave
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(44100)
            w.writeframes((b"\x00\x20" * 50 + b"\x00\xe0" * 50) * 44 * n)  # 0,1 detik per huruf
        return buf.getvalue()

    def render(self, d) -> bytes:
        video, audio = (self.assets[d[k]["asset_id"]] for k in ("video", "audio"))
        if not self.mux:
            return video
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            (t / "v.mp4").write_bytes(video)
            (t / "a.mp3").write_bytes(audio)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", t / "v.mp4", "-i", t / "a.mp3", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-shortest", t / "o.mp4"], check=True)
            return (t / "o.mp4").read_bytes()


if __name__ == "__main__":
    f = FakeHeyGen(int(sys.argv[1]), mux=True)
    f.library = [({"id": "v1", "status": "completed", "title": "～がする", "created_at": 1700000000},
                  {"scenes": [{"elements": [{"type": "avatar", "avatar_id": "look-1", "engine": "avatar_vi"}], "script": [{"text": "a", "voice_id": VOICE}]}]})]
    if len(sys.argv) > 2:  # naskah satu video lagi: judul di baris pertama, naskah bertag sesudahnya (e2e/spoken-script.mjs)
        name, text = Path(sys.argv[2]).read_text().split("\n", 1)
        f.library.append(({"id": "v2", "status": "completed", "title": name, "created_at": 1700000001}, {"scenes": [{"script": [{"text": text, "voice_id": VOICE}]}]}))
    print(f.url, flush=True)
    threading.Event().wait()
