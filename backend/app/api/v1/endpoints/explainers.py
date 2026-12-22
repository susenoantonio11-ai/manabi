"""Video pembahasan マナビ先生 (docs/60). Siswa: hanya membaca naskah approved. Admin: buat, tinjau, setujui."""
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Query, Request, Response, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.explainer import (
    AdminItem, AdminOut, GenerateIn, PatchIn, PlayerOut, RejectIn, SourceOut, TargetIn,
)
from app.services import explainer_service as svc

router = APIRouter(prefix="/study/explainers", tags=["explainers"])
admin_router = APIRouter(prefix="/admin/explainers", tags=["explainers"])


@router.get("", response_model=list[PlayerOut])
def published(user: CurrentUser, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    return svc.published(db, [k[:160] for k in key])


@admin_router.get("", response_model=list[AdminItem])
def list_scripts(admin: AdminUser, db: DbSession, key: str | None = Query(default=None, max_length=160)):
    out = svc.list_admin(db, admin, key)
    db.commit()
    return out


@admin_router.post("/source", response_model=SourceOut)
def preview_source(body: TargetIn, admin: AdminUser, db: DbSession):
    """Materi dan soal yang akan dipakai naskah, tanpa memanggil AI."""
    s = svc.build_source(db, admin, body.key, body.material)
    return SourceOut(key=body.key, source=s, warnings=svc.source_warnings(s))


@admin_router.post("", response_model=list[AdminOut], status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def generate(request: Request, body: GenerateIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    rows = svc.generate(db, admin, body)
    db.commit()
    background.add_task(svc.run_generation, [x.id for x in rows], admin.id)
    return [svc.admin_out(db, admin, x) for x in rows]


@admin_router.get("/{eid}", response_model=AdminOut)
def get_script(eid: uuid.UUID, admin: AdminUser, db: DbSession):
    out = svc.admin_out(db, admin, svc._get(db, eid))
    db.commit()
    return out


@admin_router.patch("/{eid}", response_model=AdminOut)
def edit_script(eid: uuid.UUID, body: PatchIn, admin: AdminUser, db: DbSession):
    x = svc.update(db, admin, eid, body.scenes)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{eid}/approve", response_model=AdminOut)
def approve(eid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.approve(db, admin, eid)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{eid}/reject", response_model=AdminOut)
def reject(eid: uuid.UUID, body: RejectIn, admin: AdminUser, db: DbSession):
    x = svc.reject(db, admin, eid, body.note)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.delete("/{eid}", status_code=status.HTTP_204_NO_CONTENT)
def delete(eid: uuid.UUID, admin: AdminUser, db: DbSession):
    db.delete(svc._get(db, eid))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
