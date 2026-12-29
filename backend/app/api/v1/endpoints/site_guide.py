"""Chat mengambang マナビ先生. Publik: tamu dijawab dari jawaban siap pakai tanpa AI (docs/124, docs/201)."""
from fastapi import APIRouter, Request

from app.ai import guide_templates as guide
from app.api.deps import DbSession, OptionalUser
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.schemas.site_guide import GuideIn, GuideLang, GuideOut, GuideStatus
from app.services import site_guide as svc

router = APIRouter(prefix="/site/sensei", tags=["site"])


@router.get("", response_model=GuideStatus)
def guide_status(user: OptionalUser, lang: GuideLang = "id"):
    # Tamu tidak memakai AI, jadi chatnya tetap menjawab walau AI mati
    if user is None:
        return GuideStatus(configured=True, ai=False, intro=guide.INTRO.get(lang), questions=guide.suggestions(guide.STARTERS, lang))
    return GuideStatus(configured=get_settings().resolved_ai_provider != "none", ai=True)


@router.post("/messages", response_model=GuideOut)
@limiter.limit("30/minute")
def ask(request: Request, body: GuideIn, user: OptionalUser, db: DbSession):
    out = svc.ask(db, user, body, client_ip(request))
    db.commit()
    return GuideOut(reply=out.reply, links=out.links, suggestions=out.suggestions, lang=out.lang)
