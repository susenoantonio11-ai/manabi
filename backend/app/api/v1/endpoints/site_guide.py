"""Chat mengambang マナビ先生. Publik: tamu juga boleh bertanya, dengan batas pemakaian (docs/123)."""
from fastapi import APIRouter, Request

from app.api.deps import DbSession, OptionalUser
from app.core.config import get_settings
from app.core.rate_limit import client_ip, limiter
from app.schemas.site_guide import GuideIn, GuideOut, GuideStatus
from app.services import site_guide as svc

router = APIRouter(prefix="/site/sensei", tags=["site"])


@router.get("", response_model=GuideStatus)
def guide_status():
    return GuideStatus(configured=get_settings().resolved_ai_provider != "none")


@router.post("/messages", response_model=GuideOut)
@limiter.limit("8/minute")
def ask(request: Request, body: GuideIn, user: OptionalUser, db: DbSession):
    out = svc.ask(db, user, body, client_ip(request))
    db.commit()
    return GuideOut(reply=out.reply, links=out.links)
