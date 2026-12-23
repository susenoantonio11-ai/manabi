"""Kode gestur dan ekspresi untuk setiap video avatar (docs/83): dibaca AI Worker satu per satu di jalur pelan.

Hasil disimpan di explainer_videos.gestures dan tidak mengubah video, papan, atau status tayangnya:
{status: wait | done | failed, n: percobaan, at, version, on: original | result, gestures, expressions, bases}."""
import logging
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import ExplainerVideo
from app.schemas.explainer_video import GesturesDoneIn, GesturesOut
from app.services.gesture_codes import VERSION
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.gestures")
WAITING = timedelta(hours=2)
RETRY = timedelta(minutes=5)
MAX_TRIES = 3


def _now() -> datetime:
    return datetime.now(UTC)


def _waiting(g: dict | None) -> bool:
    return bool(g) and g["status"] == "wait" and datetime.fromisoformat(g["at"]) > _now() - WAITING


def _due(x: ExplainerVideo) -> bool:
    g = x.gestures
    if g is None or g["version"] < VERSION:
        return True
    return g["status"] != "done" and g["n"] < MAX_TRIES and datetime.fromisoformat(g["at"]) < _now() - (WAITING if g["status"] == "wait" else RETRY)


def ensure(db: Session) -> None:
    """Kirim satu video yang gesturnya belum dibaca. Dipanggil saat admin membuka daftar dan setelah satu pembacaan selesai."""
    s = get_settings()
    if not s.remote_worker_enabled:
        return
    V = ExplainerVideo
    rows = db.scalars(select(V).where(V.status.in_(("review", "approved", "rejected")), V.video_key.is_not(None), V.redo_at.is_(None), V.storage_backend == "s3")
                      .order_by(V.created_at.desc()).with_for_update(skip_locked=True)).all()
    x = None if any(_waiting(r.gestures) for r in rows) else next((r for r in rows if _due(r)), None)
    if x is None:
        db.commit()
        return
    old = x.gestures if x.gestures and x.gestures["version"] == VERSION else None
    n = (old["n"] if old else 0) + 1
    x.gestures = {"status": "wait", "n": n, "at": _now().isoformat(), "version": VERSION}
    db.commit()
    try:
        r = httpx.post(f"{s.ai_worker_url.rstrip('/')}/v1/gestures", json={"job_id": str(x.id), "run": n},
                       headers={"Authorization": f"Bearer {s.ai_worker_token.get_secret_value()}"}, timeout=s.ai_worker_dispatch_timeout)
        ok = r.status_code in (200, 202)
    except httpx.HTTPError as e:
        log.warning("Worker tidak bisa dihubungi untuk gestur %s: %s", x.id, type(e).__name__)
        ok = False
    if not ok:  # belum sampai, jadi tidak dihitung sebagai percobaan
        db.refresh(x)
        x.gestures = {**x.gestures, "status": "failed", "n": n - 1}
        db.commit()


def _running(db: Session, vid: uuid.UUID, run: int) -> ExplainerVideo:
    x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update())
    if x is None or not x.gestures or x.gestures["status"] != "wait" or x.gestures["n"] != run:
        raise HTTPException(409, {"code": "stale_run", "message": "Percobaan ini sudah tidak berlaku"})
    return x


def start(db: Session, vid: uuid.UUID, run: int) -> dict:
    """Berkas asli dipakai bila masih ada. Versi perbaikan dan video tanpa berkas asli dibaca dari hasil olahannya."""
    x = _running(db, vid, run)
    original = bool(x.original_key) and not x.fixes
    x.gestures = {**x.gestures, "on": "original" if original else "result"}
    try:
        url = get_storage(x.storage_backend).presign_get(x.original_key if original else x.video_key, mime=x.mime_type if original else "video/mp4")
    except StorageError as e:
        raise HTTPException(503, {"code": "storage_unavailable", "message": "Object storage tidak tersedia"}) from e
    return {"url": url, "stacked": x.keyed and not original}


def done(db: Session, vid: uuid.UUID, body: GesturesDoneIn) -> None:
    x = _running(db, vid, body.run)
    x.gestures = {**x.gestures, "status": "done", "at": _now().isoformat(), **body.model_dump(exclude={"run"})}


def failed(db: Session, vid: uuid.UUID, run: int, message: str) -> None:
    x = _running(db, vid, run)
    log.warning("Gestur video %s belum terbaca: %s", vid, message)
    x.gestures = {**x.gestures, "status": "failed", "at": _now().isoformat()}


def out(x: ExplainerVideo) -> GesturesOut | None:
    g = x.gestures
    if g is None:
        return None
    return GesturesOut(status=g["status"], on=g.get("on"), gestures=g.get("gestures") or [], expressions=g.get("expressions") or [], bases=g.get("bases") or [])
