"""Klien API HeyGen untuk membuat video Sensei dari MANABI (docs/82).

Suara Sensei dibuat dengan suara klon di My Voices akun HeyGen (`speak`), lalu Lipsync (`POST /v3/lipsyncs`): video dasar dan suara baru dikirim, HeyGen menggambar ulang mulutnya,
gerak tangan dan badan tetap dari video dasar. Kunci dibaca lewat ai_keys (terenkripsi di database) dan hanya dikirim di
header ke api.heygen.com. Pesan error tidak pernah memuat kunci.

Setiap kiriman yang memakai saldo membawa Idempotency-Key, jadi kiriman yang diulang karena jaringan putus tidak ditagih
dua kali (HeyGen mengingatnya 24 jam)."""
import io
import logging
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.core.config import get_settings
from app.services import ai_keys

log = logging.getLogger("app.heygen")
# Mode avatar -> mesin di HeyGen
AVATARS = {"avatar-6-turbo": "heygen-avatar-6-turbo", "avatar-6": "heygen-avatar-6", "avatar-v": "avatar_v"}
# Nama mesin di susunan video yang sudah jadi -> mode
SCENE_ENGINES = {"avatar_vi": "avatar-6", **{engine: m for m, engine in AVATARS.items()}}
MOTION_MAX = 1200                  # huruf arahan gerak
ASSET_MAX = 50 * 1024 * 1024
# Dolar per menit, hanya dipakai bila perkiraan resmi dari HeyGen tidak bisa diambil. Dari help.heygen.com, dibaca 2026-12-23
LIST_PRICE = {"speed": 0.84, "precision": 1.74, "avatar-6-turbo": 3.0, "avatar-6": 6.0, "avatar-v": 7.2}
# Dolar per huruf, dari daftar harga di help.heygen.com, dibaca 2026-12-23. HeyGen tidak bisa menghitung perkiraan suara lewat API
VOICE_PRICE = 15 / 1_000_000
ENGINES = ("heygen-voice-1", "starfish")
# Dibaca dari 9 video HeyGen milik user, 2026-12-23 (docs/90). Jangan diubah: inilah yang membuat suaranya sama
ELEVEN = {"engine_type": "elevenlabs", "model": "eleven_v4", "stability": 0.5}
AUDIO_MAX = 40 * 1024 * 1024
UPLOAD_STALL, UPLOAD_MAX = 30.0, 400.0  # detik tanpa kemajuan, dan lama satu unggahan
STALL, MIN_SPEED, RETRY = 15.0, 8 * 1024, 1.0  # detik tanpa kemajuan, byte per detik terendah, jeda sebelum menyambung ulang


class HeyGenError(Exception):
    """temporary = boleh dicoba lagi dengan kiriman yang sama. wait = jeda yang diminta HeyGen."""

    def __init__(self, message: str, *, temporary: bool = False, status: int = 0, wait: float = 0):
        super().__init__(message)
        self.temporary, self.status, self.wait = temporary, status, wait


@dataclass
class Voice:
    id: str
    name: str
    preview: str | None


@dataclass
class Avatar:
    id: str
    name: str
    image: str | None
    modes: list[str]


@dataclass
class Lipsync:
    status: str  # pending | running | completed | failed
    url: str | None
    message: str | None


def configured() -> bool:
    return bool(ai_keys.effective_key("heygen"))


def _fail(r: httpx.Response) -> HeyGenError:
    try:
        e = r.json().get("error") or {}
        code, text = str(e.get("code") or ""), str(e.get("message") or "")
    except (ValueError, AttributeError):
        code, text = "", ""
    s = r.status_code
    if s == 402 or any(w in f"{code} {text}".lower() for w in ("insufficient", "balance", "not enough credit", "out of credit")):
        return HeyGenError("Saldo API HeyGen tidak cukup. Isi saldonya di HeyGen, lalu coba lagi.", status=s)
    if s == 401:
        return HeyGenError("Kunci API HeyGen ditolak. Isi ulang kuncinya di Settings.", status=s)
    if s == 403:
        return HeyGenError("Kunci API HeyGen ini tidak punya izin untuk pekerjaan ini. Beri izin voices, avatars, videos, lipsync, assets, dan account di HeyGen.", status=s)
    if s in (409, 429) or s >= 500:
        try:
            wait = float(r.headers.get("Retry-After") or 0)
        except ValueError:
            wait = 0
        return HeyGenError(f"HeyGen sedang sibuk (HTTP {s})", temporary=True, status=s, wait=min(wait, 120))
    return HeyGenError(f"HeyGen menolak permintaan: {text[:200] or code or f'HTTP {s}'}", status=s)


def _call(method: str, path: str, *, key: str | None = None, idem: str | None = None, timeout: float = 30, stall: float | None = None, **kw) -> dict:
    token = key or ai_keys.effective_key("heygen")
    if not token:
        raise HeyGenError("Kunci API HeyGen belum diisi. Admin mengisinya di Settings.")
    headers = {"X-Api-Key": token, **({"Idempotency-Key": idem} if idem else {})}
    try:
        r = httpx.request(method, f"{get_settings().heygen_base_url.rstrip('/')}{path}", headers=headers, timeout=httpx.Timeout(timeout, connect=15, write=stall or timeout), **kw)
    except httpx.HTTPError as e:
        raise HeyGenError(f"HeyGen tidak bisa dihubungi ({type(e).__name__})", temporary=True) from e
    if r.status_code >= 300:
        raise _fail(r)
    try:
        return r.json()["data"]
    except (ValueError, KeyError, TypeError) as e:
        raise HeyGenError("Balasan HeyGen tidak dikenali", temporary=True) from e


def wallet(key: str | None = None) -> tuple[float, str] | None:
    """(sisa saldo, satuan). None = akun ini tidak menyebutkan saldonya."""
    d = _call("GET", "/v3/users/me", key=key, timeout=15)
    w = d.get("wallet") or {}
    if w.get("remaining_balance") is not None:
        return float(w["remaining_balance"]), "usd" if w.get("currency", "usd") == "usd" else "credit"
    u = d.get("usage_based") or {}
    return None if u.get("remaining_credits") is None else (float(u["remaining_credits"]), "credit")


def balance(key: str | None = None) -> str | None:
    """Sisa saldo dalam bentuk siap baca."""
    left = wallet(key)
    return None if left is None else f"${left[0]:,.2f}" if left[1] == "usd" else f"{left[0]:,.0f} kredit"


def verify(key: str) -> tuple[bool, str]:
    try:
        left = balance(key)
    except HeyGenError as e:
        if e.status == 403:  # kunci berizin terbatas tetap sah, hanya saldonya tidak bisa dibaca
            return True, "Kunci HeyGen diterima, tetapi tidak punya izin membaca saldo."
        return False, str(e)
    return True, f"Kunci HeyGen diterima. Sisa saldo {left}." if left else "Kunci HeyGen diterima."


def estimate(mode: str, seconds: float) -> tuple[float, str]:
    """(biaya, satuan) langsung dari HeyGen. Tidak memakai saldo."""
    body = {"video": {"type": "url", "url": "https://example.com/video.mp4"}, "audio": {"type": "url", "url": "https://example.com/audio.mp3"}, "mode": mode}
    d = _call("POST", "/v3/pricing/estimate", timeout=15, json={"type": "POST /v3/lipsyncs", "body": body, "duration_seconds": round(seconds, 1)})
    try:
        return float(d["estimated_cost"]), str(d["cost_unit"])
    except (KeyError, TypeError, ValueError) as e:
        raise HeyGenError("Perkiraan biaya dari HeyGen tidak dikenali") from e


def voices() -> list[Voice]:
    """Suara milik akun ini (My Voices). Tidak memakai saldo."""
    rows = _call("GET", "/v3/models/audio/voices?type=private&limit=50", timeout=15)
    return [Voice(str(v["voice_id"]), str(v.get("name") or v["voice_id"]), v.get("preview_audio_url")) for v in rows or [] if v.get("status") == "ACTIVE"]


def speak(voice: str, text: str, lang: str | None, engine: str) -> bytes:
    """Ucapan dengan suara klon, memakai sedikit saldo. lang kosong = bahasanya dikenali HeyGen, untuk kalimat campuran.
    engine "starfish" hanya untuk klon lama yang ditolak mesin yang sekarang."""
    body = {"voice_id": voice, "text": text, **({"language": lang} if lang else {})}
    if engine == "starfish":
        d = _call("POST", "/v3/voices/speech", timeout=60, json=body)
    else:
        d = _call("POST", "/v3/models/audio/tts", timeout=60, json={"model": engine, **body})
    with tempfile.TemporaryDirectory() as tmp:
        dst = Path(tmp) / "suara"
        try:
            download(str(d.get("audio_url") or ""), dst, AUDIO_MAX, total=240)
        except HeyGenError as e:  # ucapannya sudah dibayar, jadi tidak diminta ulang diam-diam
            raise HeyGenError(f"{e}. Tekan Buat suara lagi, yang sudah jadi tidak diulang", status=e.status) from e
        return dst.read_bytes()


def speak_video(voice: str, text: str, idem: str) -> str:
    """Ucapan dengan mesin dan setelan yang sama dengan video HeyGen milik user (ELEVEN). API suara HeyGen tidak menyediakan mesin ini,
    jadi yang dibuat adalah video satu gambar polos tanpa avatar, lalu diambil suaranya."""
    global _plain
    image = _blank()
    try:
        return _call("POST", "/v3/videos", idem=idem, timeout=60, json={
            "type": "studio", "title": "Suara MANABI", "resolution": "720p", "aspect_ratio": "16:9",
            "scenes": [{"type": "image", "source": {"type": "asset_id", "asset_id": image}, "script": text, "voice_id": voice,
                        "voice_settings": {"speed": 1, "engine_settings": ELEVEN}}]})["video_id"]
    except HeyGenError as e:
        if not e.temporary:  # mungkin gambarnya sudah tidak ada di HeyGen, jadi percobaan berikutnya mengunggah lagi
            _plain = None
        raise


_plain: str | None = None  # berlaku sampai dihapus dari akun HeyGen
_plain_lock = threading.Lock()


def _blank() -> str:
    """asset_id gambar polos. HeyGen menolak gambar yang ditulis langsung di kiriman studio, jadi diunggah dulu (tanpa saldo) dan dipakai ulang."""
    from PIL import Image
    global _plain
    with _plain_lock:  # beberapa potongan suara berjalan bersamaan
        if not _plain:
            buf = io.BytesIO()
            Image.new("RGB", (1280, 720), "white").save(buf, "PNG")
            _plain = _call("POST", "/v3/assets", idem=f"polos-{uuid.uuid4().hex}", timeout=60, files={"file": ("polos.png", buf.getvalue(), "image/png")})["asset_id"]
        return _plain


class _Timed:
    """Berkas yang berhenti dibaca setelah batas waktunya. Batas httpx hanya berlaku per potongan, jadi unggahan yang menetes bisa menggantung terus."""

    def __init__(self, f, end: float):
        self._f, self._end = f, end

    def read(self, n: int = -1) -> bytes:
        if time.monotonic() > self._end:
            raise HeyGenError("Kiriman ke HeyGen terlalu lama", temporary=True)
        return self._f.read(n)

    def __getattr__(self, name):
        return getattr(self._f, name)


def upload(src: Path, name: str, mime: str) -> str:
    """Tidak memakai saldo, jadi setiap percobaan memakai nomor kiriman baru dan tidak terikat ke kiriman lama yang macet."""
    with open(src, "rb") as f:
        return _call("POST", "/v3/assets", idem=f"berkas-{uuid.uuid4().hex}", timeout=60, stall=UPLOAD_STALL, files={"file": (name, _Timed(f, time.monotonic() + UPLOAD_MAX), mime)})["asset_id"]


def create(video: str, audio: str, mode: str, title: str, idem: str) -> str:
    """Mulai membuat video. Di sinilah saldo terpakai, setelah hasilnya selesai."""
    return _call("POST", "/v3/lipsyncs", idem=idem, timeout=60, json={
        "video": {"type": "asset_id", "asset_id": video}, "audio": {"type": "asset_id", "asset_id": audio}, "mode": mode,
        "title": title[:100], "keep_the_same_format": True})["lipsync_id"]


def get(lipsync_id: str) -> Lipsync:
    d = _call("GET", f"/v3/lipsyncs/{lipsync_id}")
    return Lipsync(str(d.get("status")), d.get("video_url"), d.get("failure_message") or d.get("failure_code"))


def avatars() -> list[Avatar]:
    """Avatar milik akun ini yang mesinnya menerima arahan gerak. Tidak memakai saldo."""
    rows = _call("GET", "/v3/avatars/looks?ownership=private&limit=50", timeout=15)
    out = []
    for a in rows or []:
        modes = [m for m, engine in AVATARS.items() if engine in (a.get("supported_api_engines") or [])]
        if modes and a.get("status") in (None, "completed"):
            out.append(Avatar(str(a["id"]), str(a.get("name") or a["id"]), a.get("preview_image_url"), modes))
    return out


def create_avatar(avatar: str, sound: dict, mode: str, motion: str, calm: bool, title: str, idem: str) -> str:
    """Video baru dengan avatar HeyGen, gerakannya mengikuti arahan. sound = `recorded` atau `spoken`. Saldo terpakai setelah selesai."""
    engine = {"type": AVATARS[mode], **({"motion_expressiveness": "less"} if calm and mode != "avatar-v" else {})}
    return _call("POST", "/v3/videos", idem=idem, timeout=60, json={
        "type": "avatar", "avatar_id": avatar, **sound, "engine": engine, "motion_prompt": motion[:MOTION_MAX],
        "resolution": "1080p", "aspect_ratio": "auto", "title": title[:100]})["video_id"]


def recorded(audio: str) -> dict:
    """Suaranya sudah jadi."""
    return {"audio_asset_id": audio}


def spoken(voice: str, script: str) -> dict:
    """Suara, mulut, dan gerakan dibuat HeyGen sekaligus dari satu naskah bertag (docs/97)."""
    return {"script": script, "voice_id": voice, "voice_settings": {"speed": 1, "engine_settings": ELEVEN}}


def last_look(known: set[str]) -> dict | None:
    """Avatar, mesin, dan suara di video terbaru yang dibuat user di HeyGen sendiri. Hanya membaca, tidak memakai saldo."""
    rows = _call("GET", "/v3/videos?limit=100", timeout=15)
    mine = [v for v in rows or [] if v.get("status") == "completed" and not str(v.get("title") or "").startswith(("MANABI ", "Suara MANABI"))]
    for v in sorted(mine, key=lambda v: str(v.get("created_at") or ""), reverse=True)[:6]:
        try:
            d = _call("GET", f"/v3/videos/{v['id']}/scenes", timeout=10)
        except HeyGenError as e:
            if e.temporary or e.status in (401, 403):
                raise
            continue  # video ini tidak menyimpan susunannya
        for s in d.get("scenes") or []:
            for a in s.get("elements") or []:
                if a.get("avatar_id") in known:
                    voice = next((t["voice_id"] for t in s.get("script") or [] if t.get("voice_id")), None)
                    return {"avatar": a["avatar_id"], "mode": SCENE_ENGINES.get(str(a.get("engine"))), "voice": voice, "title": str(v.get("title") or "")[:200]}
    return None


def library() -> list[tuple[str, str]]:
    """[(nomor, judul)] video yang sudah jadi di akun ini, yang terbaru dulu. Hanya membaca, tidak memakai saldo."""
    rows = _call("GET", "/v3/videos?limit=100", timeout=15)
    done = [v for v in rows or [] if v.get("status") == "completed" and not str(v.get("title") or "").startswith("Suara MANABI")]
    return [(str(v["id"]), str(v.get("title") or "")) for v in sorted(done, key=lambda v: str(v.get("created_at") or ""), reverse=True)]


def script_of(video_id: str) -> str:
    """Naskah yang dibacakan avatar di video itu, masih dengan tag nada dan jedanya. Kosong = HeyGen tidak menyimpannya."""
    try:
        d = _call("GET", f"/v3/videos/{video_id}/scenes", timeout=10)
    except HeyGenError as e:
        if e.temporary or e.status in (401, 403):
            raise
        return ""
    return "\n".join(str(t.get("text") or "") for s in d.get("scenes") or [] for t in s.get("script") or [])


def get_video(video_id: str) -> Lipsync:
    d = _call("GET", f"/v3/videos/{video_id}")
    return Lipsync(str(d.get("status")), d.get("video_url"), d.get("failure_message") or d.get("failure_code"))


def _slow(started: float, seen: int) -> bool:
    """Sambungan yang nyaris berhenti. Menyambung ulang jauh lebih cepat daripada menunggunya (23 Des 2026: 1 MB tertahan 8 menit)."""
    spent = time.monotonic() - started
    return spent > STALL and seen < spent * MIN_SPEED


def download(url: str, dst: Path, max_bytes: int, total: float = 1800) -> int:
    """Unduh hasilnya. Tautannya bertanda tangan, jadi kunci API tidak ikut dikirim.
    Sambungan yang putus atau macet disambung ulang dari bagian terakhir, paling lama `total` detik."""
    if not url.startswith("https://") and not get_settings().heygen_base_url.startswith("http://"):
        raise HeyGenError("Tautan hasil dari HeyGen tidak aman")
    size, refused, end = 0, 0, time.monotonic() + total
    with open(dst, "wb") as f:
        while True:
            headers = {"Accept-Encoding": "identity", **({"Range": f"bytes={size}-"} if size else {})}
            why = "macet"
            try:
                with httpx.stream("GET", url, headers=headers, follow_redirects=True, timeout=httpx.Timeout(STALL, connect=15)) as r:
                    if r.status_code >= 300:
                        refused += 1
                        if refused >= 3:
                            raise HeyGenError(f"Hasil dari HeyGen belum bisa diunduh (HTTP {r.status_code})", temporary=True)
                        why = f"HTTP {r.status_code}"
                    else:
                        if size and r.status_code != 206:  # servernya mengirim dari awal lagi
                            size = 0
                            f.seek(0)
                            f.truncate()
                        started, before, window = time.monotonic(), size, (time.monotonic(), size)
                        want = int(r.headers.get("Content-Length") or 0)
                        for chunk in r.iter_bytes():
                            f.write(chunk)
                            size += len(chunk)
                            if size > max_bytes:
                                raise HeyGenError("Hasil dari HeyGen terlalu besar")
                            if _slow(window[0], size - window[1]):
                                break
                            if time.monotonic() - window[0] > STALL:
                                window = (time.monotonic(), size)
                        else:
                            if not size:
                                raise HeyGenError("Hasil dari HeyGen kosong", temporary=True)
                            if not want or size - before >= want:
                                return size
                        log.info("Unduhan HeyGen disambung ulang setelah %.0f detik, %d byte", time.monotonic() - started, size)
            except httpx.HTTPError as e:
                why = type(e).__name__
            if time.monotonic() > end:
                raise HeyGenError(f"Unduhan hasil dari HeyGen terputus ({why})", temporary=True)
            time.sleep(RETRY)
