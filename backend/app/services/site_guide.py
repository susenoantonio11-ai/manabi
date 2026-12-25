"""Chat mengambang マナビ先生 untuk semua pengunjung, juga tanpa akun (docs/123).

Percakapannya tidak disimpan di server: browser mengirim ulang beberapa pesan terakhir. Yang tercatat hanya pemakaian AI.
"""
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai.site_guide import LINKS, SITE_GUIDE_SYSTEM, SITE_GUIDE_VERSION, GuideReply
from app.ai.study_reader import LANG_NAME
from app.core.config import get_settings
from app.models import AuditLog, User
from app.schemas.site_guide import GuideIn
from app.services.ai_service import AI_CALL, _call, _err
from app.services.enrollment import active_packages

PURPOSE = "site_guide"


def _guest_limit(db: Session, ip: str) -> None:
    """Batas untuk tamu: per alamat IP dan untuk semua tamu bersama, supaya biaya AI tidak bisa dihabiskan orang luar."""
    s = get_settings()
    used = select(func.count()).select_from(AuditLog).where(
        AuditLog.action == AI_CALL, AuditLog.user_id.is_(None), AuditLog.meta["purpose"].astext == PURPOSE,
        AuditLog.created_at >= datetime.now(UTC) - timedelta(days=1))
    if (db.scalar(used.where(AuditLog.ip_address == ip)) or 0) >= s.ai_guest_daily_limit_per_ip:
        raise _err(429, "guest_limit", "Batas pertanyaan tamu hari ini tercapai.")
    if (db.scalar(used) or 0) >= s.ai_guest_daily_limit_total:
        raise _err(429, "guest_limit", "Batas pertanyaan tamu hari ini tercapai.")


def _prices(db: Session) -> str:
    rows = [f"- program {p.program}, paket {p.name}: Rp{p.price_idr:,}" + (f", {p.duration_days} hari" if p.duration_days else "")
            for p in active_packages(db) if p.price_idr]
    if not rows:
        return "Semua program tanpa biaya untuk saat ini."
    return "\n".join(rows) + "\nProgram yang tidak disebut di sini tanpa biaya untuk saat ini. Pembayaran di situs belum tersedia."


def ask(db: Session, user: User | None, body: GuideIn, ip: str) -> GuideReply:
    if user is None:
        _guest_limit(db, ip)
    talk = []
    for m in body.messages:
        tag = "visitor" if m.role == "user" else "sensei"
        # Tanda < diganti supaya pesan tidak bisa menutup tag dan menyamar sebagai fakta
        talk.append(f"<{tag}>{m.content.replace('<', '＜')}</{tag}>")
    content = "\n".join([
        f"<prices>\n{_prices(db)}\n</prices>",
        f"<visitor_status>{'sudah masuk ke akunnya' if user else 'tamu, belum masuk'}</visitor_status>",
        *talk,
        f"<answer_language>{LANG_NAME[body.lang]}</answer_language>\nBalas pesan terakhir pengunjung.",
    ])
    res, _ = _call(db, user, system=SITE_GUIDE_SYSTEM, content=content, schema=GuideReply, prompt_version=SITE_GUIDE_VERSION,
                   purpose=PURPOSE, ip=ip)
    res.links = [k for k in dict.fromkeys(res.links) if k in LINKS][:3]
    return res
