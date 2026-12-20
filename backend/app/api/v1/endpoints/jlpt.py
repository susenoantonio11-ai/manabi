"""JLPT Hub (Course > JLPT): ringkasan per level dari modul yang sudah ada. Tanggal ujian dipilih learner sendiri."""

from fastapi import APIRouter, Query

from app.api.deps import CurrentUser, DbSession
from app.schemas.jlpt import JlptOverview
from app.services import jlpt_hub_service as svc

router = APIRouter(prefix="/jlpt", tags=["jlpt"])


@router.get("/overview", response_model=JlptOverview)
def overview(user: CurrentUser, db: DbSession, level: int | None = Query(default=None, ge=1, le=5)):
    """level 1 = N1 .. 5 = N5. Tanpa level: target learner, lalu N5."""
    out = svc.overview(db, user, level)
    db.commit()  # katalog Learning Materials menyinkronkan registrasi materi (idempotent)
    return out
