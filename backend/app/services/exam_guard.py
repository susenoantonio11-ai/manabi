"""Penjaga ujian (docs/225): aturan yang berlaku untuk satu ujian dan catatan setiap kali siswa keluar dari halamannya.

Browser hanya bisa tahu halamannya ditinggalkan. HP kedua atau orang lain di ruangan tidak terdeteksi, dan halaman wajib menulisnya."""
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models import User
from app.models.enums import ExamStatus, PracticeMode, UserRole
from app.models.learning import ExamSession
from app.schemas.exam_setup import Guard, SetupIn
from app.schemas.practice import GuardIn, GuardOut

STRICT = ("jlpt", "jft", "class")   # hanya akun official yang boleh mematikannya (user 2026-12-31 20:43 WIB)
EVENTS = 50


def settle(user: User, b: SetupIn) -> dict:
    g = b.guard or Guard(on=b.kind != "prep")
    if b.kind in STRICT and user.role != UserRole.ADMIN:
        g = g.model_copy(update={"on": True, "full": True, "leave": True, "copy_": True})
    return g.model_dump(by_alias=True)


def record(db: Session, user: User, s: ExamSession, e: GuardIn) -> GuardOut:
    db.refresh(s, with_for_update=True)
    rule = ((s.config or {}).get("rules") or {}).get("guard") or {}
    log = dict(s.guard_log or {})
    if s.status == ExamStatus.IN_PROGRESS and rule.get("on") and rule.get(e.kind):
        log[e.kind] = log.get(e.kind, 0) + 1
        log["seconds"] = log.get("seconds", 0) + (e.seconds if e.kind != "copy" else 0)
        log["events"] = [*log.get("events", []), {"kind": e.kind, "seconds": e.seconds, "at": datetime.now(UTC).isoformat()}][-EVENTS:]
        s.guard_log = log
        db.flush()
        limit = rule.get("limit") or 0
        # Ruang Belajar tidak dikumpulkan: ruangnya sendiri yang menutup lembarnya
        if rule.get("after") == "submit" and limit and _warnings(log) > limit and s.mode != PracticeMode.LEARNING:
            from app.services import practice_service
            practice_service.submit(db, user, s)
    return GuardOut(leave=log.get("leave", 0), full=log.get("full", 0), copy_=log.get("copy", 0), seconds=log.get("seconds", 0),
                    warnings=_warnings(log), closed=s.status != ExamStatus.IN_PROGRESS)


def _warnings(log: dict) -> int:
    return log.get("leave", 0) + log.get("full", 0)
