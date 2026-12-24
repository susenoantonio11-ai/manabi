"""Video halaman (docs/106). Video baru langsung tayang, versi lama disimpan supaya bisa dipakai lagi."""
import uuid

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import ExplainerVideo, PageVideo, User
from app.models.enums import MediaKind
from app.schemas.page_video import PageVideoAdminOut, PageVideoFacts, PageVideoIn, PageVideoOut, SenseiVideoOut
from app.services import audit, media_service
from app.services.storage import StorageError, get_storage, media_prefix, safe_name

URL_TTL = 6 * 3600  # sekali alamat dibuka, video panjang tetap bisa digeser tanpa terputus
POSTER = "sampul.jpg"


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def _is_video(filename: str) -> None:
    if media_service.classify(filename)[0] != MediaKind.VIDEO:
        raise _err(415, "unsupported_media", "Unggah file video: mp4, mov, atau webm")


def get(db: Session, vid: uuid.UUID) -> PageVideo:
    x = db.get(PageVideo, vid)
    if x is None:
        raise _err(404, "not_found", "Video tidak ditemukan")
    return x


def _switch(db: Session, slot: str, x: PageVideo | None) -> None:
    db.execute(update(PageVideo).where(PageVideo.slot == slot, PageVideo.active).values(active=False))
    if x is not None:
        x.active = True
        db.add(x)
    db.flush()


def _create(db: Session, user: User, f: PageVideoFacts, **file) -> PageVideo:
    x = PageVideo(slot=f.slot, filename=f.filename, width=f.width, height=f.height, duration=f.duration, created_by=user.id, **file)
    _switch(db, f.slot, x)
    audit.record(db, "page_video.upload", user.id, "page_video", str(x.id), meta={"slot": f.slot})
    return x


def register(db: Session, user: User, body: PageVideoIn) -> PageVideo:
    _is_video(body.filename)
    if db.scalar(select(PageVideo.id).where(PageVideo.video_key == body.video)) is not None:
        raise _err(409, "already_registered", "File ini sudah terdaftar")
    backend, _, mime, size = media_service.verified_upload(db, user, body.video, body.filename)
    media_service.verified_upload(db, user, body.poster, POSTER)
    return _create(db, user, body, storage_backend=backend, video_key=body.video, poster_key=body.poster, mime_type=mime, size_bytes=size)


def register_local(db: Session, user: User, f: PageVideoFacts, video: bytes, poster: bytes) -> PageVideo:
    """Hanya development (storage lokal)."""
    _is_video(f.filename)
    mime = media_service.classify(f.filename)[1]
    if not media_service.sniff_ok(video, mime) or not media_service.sniff_ok(poster, "image/jpeg"):
        raise _err(422, "media_rejected", "Ukuran, tipe, atau isi file tidak sesuai")
    st = get_storage("local")
    return _create(db, user, f, storage_backend="local", mime_type=mime, size_bytes=len(video),
                   video_key=st.put(user.id, safe_name(f.filename), video, prefix=media_prefix(user.id)),
                   poster_key=st.put(user.id, POSTER, poster, prefix=media_prefix(user.id)))


def use(db: Session, user: User, vid: uuid.UUID) -> PageVideo:
    x = get(db, vid)
    _switch(db, x.slot, x)
    audit.record(db, "page_video.use", user.id, "page_video", str(x.id), meta={"slot": x.slot})
    return x


def reset(db: Session, user: User, slot: str) -> None:
    """Kembali ke video bawaan. Video yang sudah diunggah tetap tersimpan."""
    _switch(db, slot, None)
    audit.record(db, "page_video.reset", user.id, "page_video", slot)


def delete(db: Session, user: User, vid: uuid.UUID) -> tuple[str, str, str]:
    x = get(db, vid)
    if x.active:
        raise _err(409, "in_use", "Video ini sedang tayang. Ganti dulu dengan video lain atau video bawaan.")
    files = (x.storage_backend, x.video_key, x.poster_key)
    audit.record(db, "page_video.delete", user.id, "page_video", str(x.id), meta={"slot": x.slot})
    db.delete(x)
    return files


def remove_files(backend: str, *keys: str) -> None:
    for k in keys:
        try:
            get_storage(backend).delete(k)
        except StorageError:  # barisnya sudah terhapus, sisa berkas tidak mengganggu halaman
            pass


def location(x: PageVideo, poster: bool) -> tuple[str, str]:
    return (x.poster_key, "image/jpeg") if poster else (x.video_key, "video/mp4" if x.mime_type == "video/quicktime" else x.mime_type)


def signed(x: PageVideo, poster: bool) -> str:
    key, mime = location(x, poster)
    try:
        return get_storage("s3").presign_get(key, mime=mime, ttl=URL_TTL)
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e


def _urls(x: PageVideo, base: str) -> dict:
    return {"url": f"/api/v1{base}/{x.id}/file", "poster": f"/api/v1{base}/{x.id}/poster"}


def _columns(x: PageVideo) -> dict:
    return {c.key: getattr(x, c.key) for c in x.__table__.columns}


def public(db: Session) -> list[PageVideoOut]:
    rows = db.scalars(select(PageVideo).where(PageVideo.active))
    return [PageVideoOut.model_validate(_columns(x) | _urls(x, "/site/videos")) for x in rows]


def admin_out(x: PageVideo) -> PageVideoAdminOut:
    urls = {"url": signed(x, False), "poster": signed(x, True)} if x.storage_backend == "s3" else _urls(x, "/admin/site/videos")
    return PageVideoAdminOut.model_validate(_columns(x) | urls)


def list_admin(db: Session) -> list[PageVideoAdminOut]:
    return [admin_out(x) for x in db.scalars(select(PageVideo).order_by(PageVideo.active.desc(), PageVideo.created_at.desc()))]


def sensei(db: Session) -> list[SenseiVideoOut]:
    """Hanya membaca, tidak menjalankan pekerjaan latar seperti daftar di Add Material."""
    rows = db.scalars(select(ExplainerVideo).where(ExplainerVideo.status.in_(("approved", "review"))).order_by(ExplainerVideo.created_at.desc()).limit(500))
    return [SenseiVideoOut(id=x.id, key=x.target_key, title=x.title, level=x.source.get("level"), lang=x.lang, status=x.status) for x in rows]
