"""Kuis berbantuan AI di Tambah Materi (docs/131): ADMIN ONLY."""
import uuid

from fastapi import APIRouter, BackgroundTasks, Query, Request, Response, status

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.quiz import CheckIn, ItemIn, MoreIn, QuizIn, QuizOut, QuizPatch, QuizSetup, QuizSummary, RewriteIn, ShelfCell
from app.services import quiz_service as svc

router = APIRouter(prefix="/admin/quizzes", tags=["quizzes"])


def _done(db, d) -> QuizOut:
    db.commit()
    db.refresh(d)
    return svc.out(db, d)


@router.get("", response_model=list[QuizSummary])
def list_quizzes(admin: AdminUser, db: DbSession):
    return svc.list_all(db)


@router.get("/setup", response_model=QuizSetup)
def setup(admin: AdminUser):
    return svc.setup()


@router.get("/shelf", response_model=list[ShelfCell])
def shelf(admin: AdminUser, db: DbSession):
    return svc.shelf(db)


@router.post("", response_model=QuizOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def create(request: Request, body: QuizIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    d = svc.create(db, admin, body)
    out = _done(db, d)
    if d.status == "writing":
        background.add_task(svc.run_writing, d.id, admin.id, body.note)
    return out


@router.get("/{did}", response_model=QuizOut)
def get_quiz(did: uuid.UUID, admin: AdminUser, db: DbSession):
    d = svc.get(db, did)
    db.commit()
    return svc.out(db, d)


@router.patch("/{did}", response_model=QuizOut)
def patch(did: uuid.UUID, body: QuizPatch, admin: AdminUser, db: DbSession):
    return _done(db, svc.patch(db, did, body))


@router.delete("/{did}", status_code=status.HTTP_204_NO_CONTENT)
def delete(did: uuid.UUID, admin: AdminUser, db: DbSession):
    svc.delete(db, admin, did)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{did}/more", response_model=QuizOut)
@limiter.limit("20/minute")
def more(request: Request, did: uuid.UUID, body: MoreIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    out = _done(db, svc.more(db, admin, did, body.count))
    background.add_task(svc.run_writing, did, admin.id, body.note)
    return out


@router.post("/{did}/items", response_model=QuizOut)
def add_item(did: uuid.UUID, admin: AdminUser, db: DbSession, kind: str = Query(max_length=32)):
    return _done(db, svc.add_blank(db, did, kind))


@router.put("/{did}/items/{iid}", response_model=QuizOut)
def edit_item(did: uuid.UUID, iid: str, body: ItemIn, admin: AdminUser, db: DbSession):
    return _done(db, svc.edit(db, did, iid, body))


@router.delete("/{did}/items/{iid}", response_model=QuizOut)
def remove_item(did: uuid.UUID, iid: str, admin: AdminUser, db: DbSession):
    return _done(db, svc.remove(db, did, iid))


@router.post("/{did}/items/{iid}/rewrite", response_model=QuizOut)
@limiter.limit("30/minute")
def rewrite_item(request: Request, did: uuid.UUID, iid: str, body: RewriteIn, admin: AdminUser, db: DbSession):
    return _done(db, svc.rewrite(db, admin, did, iid, body.note))


@router.post("/{did}/check", response_model=QuizOut)
def mark_checked(did: uuid.UUID, body: CheckIn, admin: AdminUser, db: DbSession):
    return _done(db, svc.mark(db, did, body.ids, body.checked))


@router.post("/{did}/recheck", response_model=QuizOut)
@limiter.limit("20/minute")
def recheck(request: Request, did: uuid.UUID, admin: AdminUser, db: DbSession):
    return _done(db, svc.recheck(db, admin, did))


@router.post("/{did}/audio", response_model=QuizOut)
def make_audio(did: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    out = _done(db, svc.start_voice(db, did))
    background.add_task(svc.run_voice, did, admin.id)
    return out


@router.post("/{did}/publish", response_model=QuizOut)
def publish(did: uuid.UUID, admin: AdminUser, db: DbSession):
    return _done(db, svc.publish(db, admin, did))


@router.post("/{did}/withdraw", response_model=QuizOut)
def withdraw(did: uuid.UUID, admin: AdminUser, db: DbSession):
    return _done(db, svc.withdraw(db, admin, did))
