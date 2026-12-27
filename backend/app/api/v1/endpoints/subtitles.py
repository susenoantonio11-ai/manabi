"""Pelengkap subtitle 12 bahasa di Tambah Materi (docs/152): ADMIN ONLY."""
from fastapi import APIRouter, Request

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.subtitle import FillIn, FillOverview
from app.services import subtitle_fill as svc

router = APIRouter(prefix="/admin/subtitles", tags=["subtitles"])


@router.get("", response_model=FillOverview)
def overview(admin: AdminUser, db: DbSession):
    return svc.overview(db)


@router.put("", response_model=FillOverview)
@limiter.limit("20/minute")
def switch(request: Request, body: FillIn, admin: AdminUser, db: DbSession):
    svc.switch(db, admin, body.on)
    db.commit()
    return svc.overview(db)
