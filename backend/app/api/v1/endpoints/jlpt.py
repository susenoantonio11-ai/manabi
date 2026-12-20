"""JLPT Hub (Course > JLPT): ringkasan per level dari modul yang sudah ada + jadwal ujian yang diatur admin."""
import uuid

from fastapi import APIRouter, Query, Response, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.schemas.jlpt import ExamSessionIn, ExamSessionOut, JlptOverview
from app.services import jlpt_hub_service as svc

router = APIRouter(prefix="/jlpt", tags=["jlpt"])


@router.get("/overview", response_model=JlptOverview)
def overview(user: CurrentUser, db: DbSession, level: int | None = Query(default=None, ge=1, le=5)):
    """level 1 = N1 .. 5 = N5. Tanpa level: target learner, lalu N5."""
    out = svc.overview(db, user, level)
    db.commit()  # katalog Learning Materials menyinkronkan registrasi materi (idempotent)
    return out


@router.get("/exam-sessions", response_model=list[ExamSessionOut])
def exam_sessions(user: CurrentUser, db: DbSession):
    return svc.list_sessions(db)


@router.post("/exam-sessions", response_model=ExamSessionOut, status_code=status.HTTP_201_CREATED)
def create_exam_session(body: ExamSessionIn, admin: AdminUser, db: DbSession):
    out = svc.create_session(db, admin, body)
    db.commit()
    return out


@router.delete("/exam-sessions/{sid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exam_session(sid: uuid.UUID, admin: AdminUser, db: DbSession):
    svc.delete_session(db, admin, sid)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
