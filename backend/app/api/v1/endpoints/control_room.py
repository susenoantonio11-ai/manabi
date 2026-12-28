"""Ruang kendali akun official (docs/172): ADMIN ONLY. Hanya membaca, setiap perubahan lewat endpoint kerjanya sendiri."""
from fastapi import APIRouter

from app.api.deps import AdminUser, DbSession
from app.api.v1.endpoints.site_settings import _landing_bg, _stock_shown
from app.schemas.control_room import Board, Machine, StudentRow, Switches
from app.services import control_room as svc

router = APIRouter(prefix="/admin/control-room", tags=["admin"])


@router.get("", response_model=Board)
def board(admin: AdminUser, db: DbSession):
    out = svc.board(db, admin)
    db.commit()     # materi baru yang disinkronkan dan antrean AI yang dilepas saat dihitung
    return out


@router.get("/switches", response_model=Switches)
def switches(_: AdminUser, db: DbSession):
    return svc.switches(db, _landing_bg(db), _stock_shown(db))


@router.get("/machine", response_model=Machine)
def machine(_: AdminUser, db: DbSession):
    return svc.machine(db)


@router.get("/students", response_model=list[StudentRow])
def students(_: AdminUser, db: DbSession):
    return svc.students(db)
