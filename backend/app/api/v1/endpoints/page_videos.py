"""Video halaman (docs/106): dibaca publik, diganti hanya akun official (role admin)."""
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse, RedirectResponse

from app.api.deps import AdminUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.models import PageVideo
from app.schemas.page_video import PageVideoAdminOut, PageVideoFacts, PageVideoIn, PageVideoOut, SenseiVideoOut, Slot
from app.services import page_videos as svc
from app.services.media_service import VIDEO_MAX_MB
from app.services.storage import get_storage

router = APIRouter(prefix="/site/videos", tags=["site"])
admin_router = APIRouter(prefix="/admin/site/videos", tags=["site"])


def _open(x: PageVideo, poster: bool):
    if x.storage_backend == "s3":
        return RedirectResponse(svc.signed(x, poster), status_code=307, headers={"Cache-Control": "no-store"})
    key, mime = svc.location(x, poster)
    return FileResponse(get_storage("local").path_of(key), media_type=mime)


def _live(db: DbSession, vid: uuid.UUID) -> PageVideo:
    x = svc.get(db, vid)
    if not x.active:
        raise HTTPException(404, {"code": "not_found", "message": "Video tidak ditemukan"})
    return x


@router.get("", response_model=list[PageVideoOut])
def live_videos(db: DbSession):
    """Hanya tempat yang videonya sudah diganti. Tempat lain memakai video bawaan."""
    return svc.public(db)


@router.get("/{vid}/file")
def live_file(vid: uuid.UUID, db: DbSession):
    """Dialihkan ke alamat bertanda tangan yang baru setiap kali diputar, jadi halaman yang lama terbuka tetap bisa memutar."""
    return _open(_live(db, vid), False)


@router.get("/{vid}/poster")
def live_poster(vid: uuid.UUID, db: DbSession):
    return _open(_live(db, vid), True)


@admin_router.get("", response_model=list[PageVideoAdminOut])
def list_videos(admin: AdminUser, db: DbSession):
    return svc.list_admin(db)


@admin_router.get("/sensei", response_model=list[SenseiVideoOut])
def sensei_videos(admin: AdminUser, db: DbSession):
    return svc.sensei(db)


@admin_router.get("/{vid}/file")
def admin_file(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return _open(svc.get(db, vid), False)


@admin_router.get("/{vid}/poster")
def admin_poster(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return _open(svc.get(db, vid), True)


@admin_router.post("", response_model=PageVideoAdminOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def register(request: Request, body: PageVideoIn, admin: AdminUser, db: DbSession):
    x = svc.register(db, admin, body)
    db.commit()
    return svc.admin_out(x)


@admin_router.post("/upload", response_model=PageVideoAdminOut, status_code=status.HTTP_201_CREATED)
async def upload_local(admin: AdminUser, db: DbSession, facts: Annotated[str, Form(max_length=2000)], video: UploadFile = File(...), poster: UploadFile = File(...)):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(400, {"code": "use_blob_upload", "message": "Di server ini video diunggah langsung ke object storage"})
    data = await video.read(VIDEO_MAX_MB * 1024 * 1024 + 1)
    if len(data) > VIDEO_MAX_MB * 1024 * 1024:
        raise HTTPException(413, {"code": "file_too_large", "message": f"Ukuran video maksimal {VIDEO_MAX_MB} MB"})
    x = svc.register_local(db, admin, PageVideoFacts.model_validate_json(facts), data, await poster.read())
    db.commit()
    return svc.admin_out(x)


@admin_router.post("/{vid}/use", response_model=PageVideoAdminOut)
@limiter.limit("60/minute")
def use(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.use(db, admin, vid)
    db.commit()
    return svc.admin_out(x)


@admin_router.delete("/slot/{slot}", status_code=status.HTTP_204_NO_CONTENT)
def reset(slot: Slot, admin: AdminUser, db: DbSession):
    svc.reset(db, admin, slot)
    db.commit()


@admin_router.delete("/{vid}", status_code=status.HTTP_204_NO_CONTENT)
def delete(vid: uuid.UUID, admin: AdminUser, db: DbSession, background: BackgroundTasks):
    files = svc.delete(db, admin, vid)
    db.commit()
    background.add_task(svc.remove_files, *files)
