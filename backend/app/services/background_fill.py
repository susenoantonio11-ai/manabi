"""Pekerjaan AI yang melengkapi isi kosong di latar belakang: subtitle (docs/152) dan コツ (docs/153).

Setiap percobaan dicatat di audit log, jadi batas per 24 jam dan jedanya tetap benar setelah server dimulai ulang.
"""
import logging
import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal, engine
from app.models import AuditLog, SiteSetting, User
from app.services import audit

log = logging.getLogger("app.background_fill")
EVERY = 15                              # detik antar permintaan, supaya batas per menit tetap longgar untuk siswa
IDLE = 60
PAUSE = timedelta(hours=1)
SKIP = timedelta(days=7)
MAX_FAILED = 2
# Masalahnya di layanan AI, bukan di isinya: semua pekerjaan ditunda
AI_DOWN = ("ai_rate_limited", "ai_unavailable", "ai_network", "ai_timeout", "ai_auth", "ai_model", "ai_not_configured")


def setting(db: Session, key: str) -> SiteSetting | None:
    return db.get(SiteSetting, key, populate_existing=True)


def switch(db: Session, admin: User, key: str, action: str, on: bool) -> None:
    """Menyalakan lagi juga menghapus jeda dan mencoba ulang yang tadi gagal. Batas hariannya tetap berlaku."""
    row = setting(db, key)
    if row is None:
        row = SiteSetting(key=key)
        db.add(row)
    row.value, row.updated_by, row.updated_at = "on" if on else "off", admin.id, datetime.now(UTC)
    audit.record(db, action, admin.id, "site_setting", key, meta={"on": on})


def _tried(action: str, since: datetime):
    return select(AuditLog).where(AuditLog.action == action, AuditLog.created_at >= since)


def used(db: Session, action: str) -> int:
    return db.scalar(select(func.count()).select_from(_tried(action, datetime.now(UTC) - timedelta(days=1)).subquery())) or 0


def failures(db: Session, action: str, row: SiteSetting | None) -> list[AuditLog]:
    """Kegagalan sejak terakhir dinyalakan, yang terbaru dulu."""
    since = max(datetime.now(UTC) - SKIP, row.updated_at) if row else datetime.now(UTC) - SKIP
    return list(db.scalars(_tried(action, since).where(AuditLog.meta["code"].astext.is_not(None)).order_by(AuditLog.id.desc())))


def paused(failed: list[AuditLog]) -> datetime | None:
    until = next((x.created_at + PAUSE for x in failed if x.meta["code"] in AI_DOWN), None)
    return until if until and until > datetime.now(UTC) else None


def reason(e: Exception, what: str) -> dict:
    """Kode dan pesan kegagalan untuk audit log."""
    if isinstance(e, HTTPException):
        detail = e.detail if isinstance(e.detail, dict) else {}
        return {"code": detail.get("code") or "http_error", "message": detail.get("message") or str(e.detail)}
    log.error("%s gagal dilengkapi", what, exc_info=e)
    return {"code": "internal", "message": f"{what} gagal dibuat ({type(e).__name__})"}


def loop(key: str, is_on: Callable[[SiteSetting | None], bool], step: Callable[[Session], bool]) -> None:
    """Berjalan selama server hidup. Backend punya beberapa proses, hanya satu yang bekerja."""
    while True:
        busy = False
        try:
            with SessionLocal() as db:
                on = is_on(setting(db, key))
            if on:
                with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as lock:
                    name = func.hashtextextended(key, 0)
                    if lock.scalar(select(func.pg_try_advisory_lock(name))):
                        try:
                            with SessionLocal() as db:
                                busy = step(db)
                            if busy:
                                time.sleep(EVERY)
                        finally:
                            lock.execute(select(func.pg_advisory_unlock(name)))
        except Exception as e:  # noqa: BLE001 - database belum siap atau putus: coba lagi nanti
            log.warning("%s menunggu: %s", key, type(e).__name__)
        if not busy:
            time.sleep(IDLE)
