"""Chat mengambang マナビ先生. Publik: tamu dijawab dari jawaban siap pakai tanpa AI (docs/124, docs/205)."""
from fastapi import APIRouter, HTTPException, Request, Response

from app.ai import guide_templates as guide
from app.api.deps import DbSession, OptionalUser
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.schemas.site_guide import GuideIn, GuideLang, GuideOut, GuideStatus, VoiceIn
from app.services import site_guide as svc
from app.services import tts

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
    return GuideOut(reply=out.reply, links=out.links, suggestions=out.suggestions, lang=out.lang,
                    speech=svc.speech_lines(out.reply) if body.spoken else [])


@router.post("/voice")
@limiter.limit("60/minute")
def voice(request: Request, body: VoiceIn):
    """Suara satu kalimat jawaban Sensei, juga untuk tamu. Hanya kalimat yang ditandatangani server (docs/201)."""
    if not svc.signed(body.text, body.key):
        raise HTTPException(403, {"code": "forbidden", "message": "Kalimat ini bukan jawaban Sensei"})
    try:
        data, mime = svc.voice(body)
    except tts.TTSUnavailable as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e
    return Response(content=data, media_type=mime, headers={"cache-control": "private, max-age=3600"})
