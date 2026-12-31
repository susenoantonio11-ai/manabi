"""Data contoh untuk e2e/tip-fill.mjs: delapan pola dengan pembahasan tayang dan tanpa コツ. Database lokal saja.
Jalankan dari folder backend: PYTHONPATH=. python ../e2e/tip-fill-seed.py (isi) atau python ../e2e/tip-fill-seed.py clean (buang lagi)."""
import sys

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import AuditLog, GrammarPattern, LessonExplainer, PatternTip, SiteSetting
from app.services import pattern_tips, tip_fill

if get_settings().environment == "production" or get_settings().ai_provider != "mock":
    sys.exit("Hanya untuk database lokal dengan AI_PROVIDER=mock")
with SessionLocal() as db:
    db.execute(delete(LessonExplainer).where(LessonExplainer.prompt_version == "e2e-tip"))
    db.execute(delete(SiteSetting).where(SiteSetting.key.in_((tip_fill.SETTING, tip_fill.STAGE))))
    db.execute(delete(AuditLog).where(AuditLog.action.in_((tip_fill.TRIED, pattern_tips.DISCARDED, pattern_tips.WITHDRAWN))))
    db.execute(delete(PatternTip))
    for g in [] if sys.argv[1:] == ["clean"] else db.scalars(select(GrammarPattern).where(GrammarPattern.owner_id.is_(None), GrammarPattern.meaning_id.is_not(None)).order_by(GrammarPattern.code).limit(8)):
        db.add(LessonExplainer(target_key=f"grammar:{g.id}", mode="deep", title=g.pattern, source={"title": g.pattern, "questions": []}, source_hash="e2e", scenes=[], status="approved", prompt_version="e2e-tip"))
    db.commit()
