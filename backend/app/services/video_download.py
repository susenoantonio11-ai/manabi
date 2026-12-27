"""Unduh video Sensei dari Add Material (docs/99).

Rekaman aslinya langsung diunduh. Versi yang kalimatnya diperbaiki, dan video yang rekaman aslinya sudah dihapus, hanya punya
berkas papan (separuh atas gambar, separuh bawah topeng) yang tidak bisa ditonton begitu saja. Untuk itu AI Worker membuat
berkas biasa berlatar putih saat pertama kali diminta. Berkas itu disimpan di samping berkas papannya dan ikut terhapus."""
import hashlib
import json
import logging
import re

import httpx
from fastapi import HTTPException

from app.core.config import get_settings
from app.models import ExplainerVideo
from app.schemas.explainer_video import DownloadOut
from app.services import media_service
from app.services.explainer_service import _err
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.video_download")
SUFFIX = "-unduh.mp4"
QUEUE_TTL = 3600  # alamat unggah tetap berlaku selama permintaannya menunggu giliran


def plain_key(video_key: str) -> str:
    return video_key.removesuffix(".mp4") + SUFFIX


def source(x: ExplainerVideo) -> str | None:
    """original = rekaman apa adanya, made = harus dibuatkan berkas biasa, None = belum ada yang bisa diunduh."""
    if x.original_key and not x.fixes:
        return "original"
    if not x.video_key:
        return None
    return "made" if x.keyed else "result"


def _file(x: ExplainerVideo) -> tuple[str, str]:
    kind = source(x)
    if kind is None:
        raise _err(404, "not_found", "Videonya belum ada. Tunggu sampai selesai dibuat.")
    if kind == "original":
        return x.original_key, x.mime_type or "video/mp4"
    return (plain_key(x.video_key) if kind == "made" else x.video_key), "video/mp4"


def filename(x: ExplainerVideo, mime: str) -> str:
    """Judul materi, huruf Jepang tetap utuh. Tanda yang dilarang Windows dan macOS dibuang."""
    name = " ".join(re.sub(r'[\x00-\x1f\x7f/\\:*?"<>|]+', " ", x.title).split()).strip(". ")[:80]
    ext = {"video/webm": "webm", "video/quicktime": "mov"}.get(mime, "mp4")
    return f"{name or 'Video Sensei'} ({x.lang}).{ext}"


def out(x: ExplainerVideo) -> DownloadOut:
    key, mime = _file(x)
    if get_settings().resolved_storage_backend != "s3":  # development
        return DownloadOut(state="ready", url=f"/api/v1/admin/explainer-videos/{x.id}/download-file")
    st = get_storage(x.storage_backend)
    try:
        if source(x) == "made" and not _exists(st, key):
            _make(x, st, key)
            return DownloadOut(state="making")
        return DownloadOut(state="ready", url=st.presign_get(key, filename(x, mime), mime, attachment=True))
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e


def local_file(x: ExplainerVideo) -> tuple[str, str, str]:
    """Hanya development: tanpa AI Worker, berkas berlatar putih tidak bisa dibuat."""
    key, mime = _file(x)
    if get_settings().resolved_storage_backend != "local" or not _exists(get_storage("local"), key):
        raise _err(404, "not_found", "Tidak ditemukan")
    return key, mime, filename(x, mime)


def _exists(st, key: str) -> bool:
    try:
        return st.head(key)[0] > 0
    except StorageError:
        return False


# ------------------------------------------------------------------ lengkap dengan papan (docs/101)

FILM = 2              # naikkan bila cara menyusun videonya di sensei_film.py berubah
PICTURES_MAX = 400 * 1024 * 1024


def has_board(x: ExplainerVideo) -> bool:
    return bool(x.video_key and x.scenes) and x.status in ("review", "approved", "rejected")


def _film_key(x: ExplainerVideo, look: str, tip: dict | None) -> str:
    """Satu nama untuk satu isi papan, termasuk コツ-nya. Papan yang diedit atau tampilannya berubah mendapat berkas baru."""
    seen = json.dumps([FILM, look, x.video_key, x.lang, {**x.source, "tip": tip}, x.scenes, x.captions], sort_keys=True, ensure_ascii=False, default=str)
    return f"explainer-videos/{x.id}/papan-{hashlib.sha256(seen.encode()).hexdigest()[:16]}.mp4"


def films(x: ExplainerVideo) -> list[str]:
    if x.storage_backend != "s3":
        return []
    try:
        return get_storage("s3").keys(f"explainer-videos/{x.id}/papan-")
    except StorageError as e:
        log.warning("Video papan %s tidak terbaca: %s", x.id, e)
        return []


def board(x: ExplainerVideo, look: str, tip: dict | None = None) -> DownloadOut:
    if not has_board(x):
        raise _err(404, "not_found", "Videonya belum ada. Tunggu sampai selesai dibuat.")
    if x.storage_backend != "s3":
        raise _err(503, "storage_unavailable", "Video dengan papan hanya bisa dibuat di object storage")
    st, key = get_storage("s3"), _film_key(x, look, tip)
    pictures = key.removesuffix(".mp4") + ".bin"
    try:
        if _exists(st, key):
            for old in films(x):
                if old != key:
                    st.delete(old)
            name = filename(x, "video/mp4").removesuffix(".mp4") + " papan.mp4"
            return DownloadOut(state="ready", url=st.presign_get(key, name, "video/mp4", attachment=True))
        if not _exists(st, pictures):
            return DownloadOut(state="draw", upload=st.presign_upload(pictures, "application/octet-stream", PICTURES_MAX, ttl=QUEUE_TTL))
        try:
            _make(x, st, key, pictures)
        except HTTPException as e:
            if e.detail["code"] == "download_failed":  # percobaan berikutnya menggambar papannya lagi
                st.delete(pictures)
            raise
        return DownloadOut(state="making")
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e


def _make(x: ExplainerVideo, st, key: str, pictures: str | None = None) -> None:
    """Halaman menanyakan lagi sampai berkasnya ada. Kiriman ganda untuk berkas yang sama diabaikan worker."""
    s = get_settings()
    sorry = _err(503, "worker_unavailable", "AI Worker sedang tidak bisa dihubungi, jadi berkas unduhannya belum bisa dibuat. Coba lagi sebentar lagi.")
    if not s.remote_worker_enabled:
        raise sorry
    body = {"job_id": str(x.id), "name": key.rsplit("/", 1)[-1], "url": st.presign_get(x.video_key, mime="video/mp4", ttl=QUEUE_TTL),
            "upload": st.presign_upload(key, "video/mp4", media_service.VIDEO_MAX_MB * 1024 * 1024, ttl=QUEUE_TTL)}
    if pictures:
        body |= {"pictures": st.presign_get(pictures, ttl=QUEUE_TTL), "stacked": x.keyed}
    try:
        r = httpx.post(f"{s.ai_worker_url.rstrip('/')}/v1/{'board' if pictures else 'plain'}-videos", json=body,
                       headers={"Authorization": f"Bearer {s.ai_worker_token.get_secret_value()}"}, timeout=s.ai_worker_dispatch_timeout)
    except httpx.HTTPError as e:
        log.warning("Worker tidak bisa dihubungi untuk unduhan %s: %s", x.id, type(e).__name__)
        raise sorry from e
    if r.status_code == 409:
        raise _err(503, "download_failed", "Berkas unduhannya gagal dibuat. Coba lagi beberapa menit lagi.")
    if r.status_code not in (200, 202):
        log.warning("Worker menolak unduhan %s: HTTP %s", x.id, r.status_code)
        raise sorry
