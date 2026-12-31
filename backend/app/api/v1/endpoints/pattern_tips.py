"""コツ setiap pola kalimat, di Tambah Materi (docs/153): ADMIN ONLY. Siswa membacanya lewat /study/explainers/tips."""
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Query, Request, Response, status

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.pattern_tip import ApproveIn, ApproveOut, AutoIn, RewriteIn, TipIn, TipKey, TipOut, TipOverview, TipPage, WriteIn
from app.services import pattern_tips as svc, tip_fill

router = APIRouter(prefix="/admin/pattern-tips", tags=["pattern-tips"])


@router.get("", response_model=TipOverview)
def overview(admin: AdminUser, db: DbSession):
    out = svc.overview(db)
    db.commit()
    return out


@router.post("/write", response_model=TipOverview)
@limiter.limit("20/minute")
def write(request: Request, body: WriteIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    svc.start(db, admin, body)
    db.commit()
    if body.ai:
        background.add_task(svc.run, admin.id)
    return svc.overview(db)


@router.post("/stop", response_model=TipOverview)
def stop(admin: AdminUser, db: DbSession):
    svc.stop(db)
    db.commit()
    return svc.overview(db)


@router.put("/auto", response_model=TipOverview)
@limiter.limit("20/minute")
def auto(request: Request, body: AutoIn, admin: AdminUser, db: DbSession):
    tip_fill.switch(db, admin, body.on, body.stage)
    db.commit()
    return svc.overview(db)


@router.get("/drafts", response_model=TipPage)
def drafts(admin: AdminUser, db: DbSession, show: Literal["draft", "look", "live"] = "draft", offset: int = Query(0, ge=0), limit: int = Query(10, ge=1, le=600)):
    return svc.page(db, show, offset, limit)


@router.post("/approve", response_model=ApproveOut)
def approve(body: ApproveIn, admin: AdminUser, db: DbSession):
    out = svc.approve(db, admin, body.keys)
    db.commit()
    return out


@router.get("/one", response_model=TipOut)
def one(key: Annotated[TipKey, Query()], admin: AdminUser, db: DbSession):
    return svc.one(db, key)


@router.put("/one", response_model=TipOut)
def edit(body: TipIn, admin: AdminUser, db: DbSession):
    svc.edit(db, admin, body)
    db.commit()
    return svc.one(db, body.key)


@router.post("/one/rewrite", response_model=TipOut)
@limiter.limit("30/minute")
def rewrite(request: Request, body: RewriteIn, admin: AdminUser, db: DbSession):
    svc.rewrite(db, admin, body)
    db.commit()
    return svc.one(db, body.key)


@router.delete("/one", status_code=status.HTTP_204_NO_CONTENT)
def discard(key: Annotated[TipKey, Query()], admin: AdminUser, db: DbSession):
    svc.discard(db, admin, key)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
