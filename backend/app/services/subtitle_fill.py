"""Subtitle 12 bahasa untuk SEMUA pembahasan yang tayang, dibuat sebelum ada siswa yang memintanya (docs/152).

Dulu terjemahan baru dibuat saat siswa pertama memilih bahasanya (docs/102). Cara itu tetap ada, dan di sini yang belum ada
dilengkapi satu per satu di latar belakang:
- Hanya berjalan setelah akun official menyalakannya, karena memakai jatah AI yang sama dengan siswa.
- Paling banyak SUBTITLE_FILL_DAILY_LIMIT permintaan per 24 jam, dengan jeda di antaranya.
- Jatah AI habis atau layanannya bermasalah = berhenti dulu, lalu dilanjutkan sendiri.
- Isi yang gagal berulang kali dilewati seminggu, supaya tidak menghabiskan jatah pembahasan lain.
Setiap percobaan dicatat di audit log, jadi hitungannya tetap benar setelah server dimulai ulang.
"""
import logging
import time
import uuid
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai.study_reader import LANG_NAME
from app.ai.subtitles import SUBTITLE_PROMPT_VERSION
from app.core.config import get_settings
from app.db.session import SessionLocal, engine
from app.models import AuditLog, ExplainerSubtitle, ExplainerVideo, LessonExplainer, SiteSetting, User
from app.schemas.subtitle import FillOverview, SubtitleCell, SubtitleGap
from app.services import audit, spoken_script, subtitles
from app.services.explainer_frame import framed
from app.services.explainer_service import _keys_match

log = logging.getLogger("app.subtitle_fill")
SETTING = "subtitle_fill"
TRIED = "subtitle.fill"
WRITTEN = ("id", "ja", "en")            # sudah ada di naskah papan bersuara
EVERY = 15                              # detik antar permintaan, supaya batas per menit tetap longgar untuk siswa
IDLE = 60
PAUSE = timedelta(hours=1)
SKIP = timedelta(days=7)
MAX_FAILED = 2
# Masalahnya di layanan AI, bukan di kalimatnya: semua pekerjaan ditunda
AI_DOWN = ("ai_rate_limited", "ai_unavailable", "ai_network", "ai_timeout", "ai_auth", "ai_model", "ai_not_configured")


@dataclass(frozen=True)
class Item:
    kind: str
    id: uuid.UUID
    title: str
    texts: list[str]
    sure: bool
    langs: tuple[str, ...]


def _video(x: ExplainerVideo) -> Item:
    return Item("video", x.id, x.title, [c["text"] for c in x.captions if not c.get("note")], spoken_script.sure(x), tuple(LANG_NAME))


def _script(x: LessonExplainer) -> Item:
    return Item("script", x.id, x.title, [s["say"]["id"] for s in framed(x.scenes)], False, tuple(i for i in LANG_NAME if i not in WRITTEN))


def live(db: Session) -> list[Item]:
    """Yang bisa ditonton siswa sekarang, yang terbaru dulu. Video tanpa ucapan tidak punya subtitle."""
    out = [make(x) for model, make in ((ExplainerVideo, _video), (LessonExplainer, _script))
           for x in db.scalars(select(model).where(model.status == "approved").order_by(model.created_at.desc())) if _keys_match(db, x)]
    return [x for x in out if any(t.strip() for t in x.texts)]


def _load(db: Session, item: Item) -> Item | None:
    """Isi terbaru: admin bisa mengubah atau menurunkannya selama antrean berjalan."""
    x = db.get(ExplainerVideo if item.kind == "video" else LessonExplainer, item.id)
    return (_video if item.kind == "video" else _script)(x) if x and x.status == "approved" else None


def missing(db: Session, items: list[Item]) -> Iterator[tuple[Item, str, int]]:
    """(pembahasan, bahasa, jumlah kalimat yang belum ada)."""
    rows = {(x.video_id or x.script_id, x.lang): x.lines for x in db.scalars(select(ExplainerSubtitle).where(ExplainerSubtitle.version == SUBTITLE_PROMPT_VERSION))}
    for item in items:
        for lang in item.langs:
            done = rows.get((item.id, lang)) or {}
            if n := sum(not done.get(t) for t in subtitles.needed(item.texts, lang)):
                yield item, lang, n


# ------------------------------------------------------------------ keadaan

def _setting(db: Session) -> SiteSetting | None:
    return db.get(SiteSetting, SETTING, populate_existing=True)


def switch(db: Session, admin: User, on: bool) -> None:
    """Menyalakan lagi juga menghapus jeda dan mencoba ulang yang tadi gagal. Batas hariannya tetap berlaku."""
    row = _setting(db)
    if row is None:
        row = SiteSetting(key=SETTING)
        db.add(row)
    row.value, row.updated_by, row.updated_at = "on" if on else "off", admin.id, datetime.now(UTC)
    audit.record(db, "subtitle.fill_switch", admin.id, "site_setting", SETTING, meta={"on": on})


def _tried(since: datetime):
    return select(AuditLog).where(AuditLog.action == TRIED, AuditLog.created_at >= since)


def used(db: Session) -> int:
    return db.scalar(select(func.count()).select_from(_tried(datetime.now(UTC) - timedelta(days=1)).subquery())) or 0


def _failed(db: Session, setting: SiteSetting | None) -> list[AuditLog]:
    """Kegagalan sejak terakhir dinyalakan, yang terbaru dulu."""
    since = max(datetime.now(UTC) - SKIP, setting.updated_at) if setting else datetime.now(UTC) - SKIP
    return list(db.scalars(_tried(since).where(AuditLog.meta["code"].astext.is_not(None)).order_by(AuditLog.id.desc())))


def _paused(failed: list[AuditLog]) -> datetime | None:
    until = next((x.created_at + PAUSE for x in failed if x.meta["code"] in AI_DOWN), None)
    return until if until and until > datetime.now(UTC) else None


def _skipped(failed: list[AuditLog]) -> set[tuple[str, str]]:
    n = Counter((x.entity_id, x.meta["lang"]) for x in failed if x.meta["code"] not in AI_DOWN)
    return {k for k, v in n.items() if v >= MAX_FAILED}


def overview(db: Session) -> FillOverview:
    items, setting, s = live(db), _setting(db), get_settings()
    gaps = list(missing(db, items))
    lack, total = Counter(lang for _, lang, _ in gaps), Counter(lang for i in items for lang in i.langs)
    by: dict[uuid.UUID, list[str]] = {}
    for item, lang, _ in gaps:
        by.setdefault(item.id, []).append(lang)
    failed = _failed(db, setting)
    return FillOverview(
        ai=s.resolved_ai_provider != "none", on=bool(setting and setting.value == "on"), items=len(items),
        # Bahasa yang sudah tertulis di naskah papan bersuara dihitung lengkap
        langs=[SubtitleCell(lang=x, done=len(items) - lack[x], total=len(items)) for x in LANG_NAME],  # type: ignore[arg-type]
        gaps=[SubtitleGap(id=i.id, kind=i.kind, title=i.title, langs=by[i.id]) for i in items if i.id in by],  # type: ignore[arg-type]
        calls=sum(subtitles.calls(n, lang) for _, lang, n in gaps), used=used(db), limit=s.subtitle_fill_daily_limit,
        paused_until=_paused(failed), error=failed[0].meta.get("message") if failed and gaps else None)


# ------------------------------------------------------------------ mengerjakan

def step(db: Session) -> bool:
    """Satu permintaan AI. False = tidak ada yang bisa dikerjakan sekarang."""
    setting, s = _setting(db), get_settings()
    if not setting or setting.value != "on" or s.resolved_ai_provider == "none" or used(db) >= s.subtitle_fill_daily_limit:
        return False
    failed = _failed(db, setting)
    if _paused(failed):
        return False
    skip = _skipped(failed)
    for item, lang, _ in missing(db, live(db)):
        if (str(item.id), lang) in skip or (now := _load(db, item)) is None:
            continue
        meta: dict = {"lang": lang}
        try:
            n = subtitles.fill(db, now.kind, now.id, now.title, now.texts, lang, now.sure)  # type: ignore[arg-type]
            if n is None:       # siswa sedang memintanya sendiri
                db.rollback()
                continue
            if n == 0:
                meta |= {"code": "empty", "message": "AI tidak menerjemahkan kalimatnya."}
        except HTTPException as e:
            db.rollback()
            detail = e.detail if isinstance(e.detail, dict) else {}
            meta |= {"code": detail.get("code") or "http_error", "message": detail.get("message") or str(e.detail)}
        except Exception as e:  # noqa: BLE001 - dicatat, supaya isi yang sama tidak dicoba tanpa henti
            log.exception("Subtitle gagal dilengkapi")
            db.rollback()
            meta |= {"code": "internal", "message": f"Subtitle gagal dibuat ({type(e).__name__})"}
        audit.record(db, TRIED, None, "explainer", str(now.id), meta=meta)
        db.commit()
        return True
    return False


def run() -> None:
    """Berjalan selama server hidup. Backend punya beberapa proses, hanya satu yang bekerja."""
    while True:
        busy = False
        try:
            with SessionLocal() as db:
                row = _setting(db)
                on = bool(row and row.value == "on")
            if on:
                with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as lock:
                    key = func.hashtextextended(SETTING, 0)
                    if lock.scalar(select(func.pg_try_advisory_lock(key))):
                        try:
                            with SessionLocal() as db:
                                busy = step(db)
                            if busy:
                                time.sleep(EVERY)
                        finally:
                            lock.execute(select(func.pg_advisory_unlock(key)))
        except Exception as e:  # noqa: BLE001 - database belum siap atau putus: coba lagi nanti
            log.warning("Pelengkap subtitle menunggu: %s", type(e).__name__)
        if not busy:
            time.sleep(IDLE)
