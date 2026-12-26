"""Penjelasan jawaban yang belum ada, di Tambah Materi (docs/134): ADMIN ONLY."""
import uuid

from fastapi import APIRouter, BackgroundTasks, Query, Request, Response, status

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.explanations import ApproveIn, ApproveOut, DraftIn, DraftOut, DraftPage, RewriteIn, WhyOverview, WriteIn
from app.services import explanation_drafts as svc

router = APIRouter(prefix="/admin/explanations", tags=["explanations"])


@router.get("", response_model=WhyOverview)
def overview(admin: AdminUser, db: DbSession):
    out = svc.overview(db)
    db.commit()
    return out


@router.post("/write", response_model=WhyOverview)
@limiter.limit("20/minute")
def write(request: Request, body: WriteIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    svc.start(db, admin, body)
    db.commit()
    if body.ai:
        background.add_task(svc.run, admin.id)
    return svc.overview(db)


@router.post("/stop", response_model=WhyOverview)
def stop(admin: AdminUser, db: DbSession):
    svc.stop(db)
    db.commit()
    return svc.overview(db)


@router.get("/drafts", response_model=DraftPage)
def drafts(admin: AdminUser, db: DbSession, offset: int = Query(0, ge=0), limit: int = Query(10, ge=1, le=100), look: bool = False):
    return svc.page(db, offset, limit, look)


@router.post("/approve", response_model=ApproveOut)
def approve(body: ApproveIn, admin: AdminUser, db: DbSession):
    out = svc.approve(db, admin, body.ids)
    db.commit()
    return out


@router.put("/drafts/{qid}", response_model=DraftOut)
def edit(qid: uuid.UUID, body: DraftIn, admin: AdminUser, db: DbSession):
    svc.edit(db, qid, body)
    db.commit()
    return svc.one(db, qid)


@router.post("/drafts/{qid}/rewrite", response_model=DraftOut)
@limiter.limit("30/minute")
def rewrite(request: Request, qid: uuid.UUID, body: RewriteIn, admin: AdminUser, db: DbSession):
    svc.rewrite(db, admin, qid, body.note.strip())
    db.commit()
    return svc.one(db, qid)


@router.delete("/drafts/{qid}", status_code=status.HTTP_204_NO_CONTENT)
def discard(qid: uuid.UUID, admin: AdminUser, db: DbSession):
    svc.discard(db, qid)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
