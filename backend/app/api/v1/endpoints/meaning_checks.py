"""Arti dari AI, di Tambah Materi (docs/183): ADMIN ONLY. Siswa membacanya lewat /study/meanings dan Kamus."""
from typing import Literal

from fastapi import APIRouter, Query

from app.api.deps import AdminUser, DbSession
from app.schemas.meaning_check import CheckIn, CheckOut, Kind, Lang, MeaningOverview, MeaningPage
from app.services import meaning_checks as svc

router = APIRouter(prefix="/admin/meanings", tags=["meaning-checks"])


@router.get("", response_model=MeaningOverview)
def overview(admin: AdminUser, db: DbSession, lang: Lang = "id"):
    return svc.overview(db, lang)


@router.get("/items", response_model=MeaningPage)
def items(admin: AdminUser, db: DbSession, lang: Lang = "id", kind: Kind = "kanji", level: int | None = Query(None, ge=0, le=5),
          show: Literal["open", "done"] = "open", q: str = Query("", max_length=100), offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=100)):
    return svc.page(db, lang, kind, level, show == "done", q, offset, limit)


@router.post("/check", response_model=CheckOut)
def check(body: CheckIn, admin: AdminUser, db: DbSession):
    out = svc.check(db, admin, body)
    db.commit()
    return out
