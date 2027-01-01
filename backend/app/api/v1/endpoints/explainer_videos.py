"""Video avatar papan Pembahasan (docs/65). Siswa: hanya video approved. Admin: unggah, tinjau, setujui.
Internal: AI Worker mengambil tugas dan melaporkan hasil (token worker, percobaan lama ditolak 409)."""
import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Path, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import AdminUser, DbSession, Viewer
from app.api.v1.endpoints.documents_internal import FailedIn as OcrFailedIn
from app.api.v1.endpoints.documents_internal import PageIn as OcrPageIn
from app.api.v1.endpoints.documents_internal import StartIn as OcrStartIn
from app.api.v1.endpoints.transcriptions_internal import require_worker
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.models import ExplainerVideo, User
from app.models.enums import UserRole
from app.schemas.explainer import KEY_RE, MaterialIn
from app.schemas.explainer_video import (
    ReadyScript,
    AvatarsOut, BaseOut, BoardAiIn, BoardMaterialIn, DoneIn, DownloadOut, DraftIn, FailedIn, FixIn, GesturesDoneIn, Lang, MakeIn, MakeMode, PriceOut, ProgressIn, RunIn, ScriptIn, SpokenAll, SpokenIn, StyleIn, TrackIn, VideoAdminOut, VideoIn, VideoItem, VideoOut, VideoPatch, VideoUrl, VoiceIn, VoicesOut, WriteIn,
)
from app.schemas.subtitle import DubIn, DubOut, SubtitleIn, SubtitlesOut
from app.services import board_assistant
from app.services import board_material as board
from app.services import board_points
from app.services import explainer_video as svc
from app.services import dubbing, free_lessons, gestures, pattern_tips, speech, spoken_script, subtitles, tts, video_download, video_maker
from app.services.media_service import VIDEO_MAX_MB
from app.services.storage import get_storage

OWN_VOICE_MB = 60
# Tanpa gerbang siswa: tamu hanya mendapat materi contoh, diperiksa di _open (docs/166)
open_router = APIRouter(prefix="/study/explainers/videos", tags=["explainer-videos"])
admin_router = APIRouter(prefix="/admin/explainer-videos", tags=["explainer-videos"])
internal_router = APIRouter(prefix="/internal/explainer-videos", tags=["internal"], dependencies=[Depends(require_worker)],
                            include_in_schema=False)


def _open(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = svc.playable(db, vid, admin=user.role == UserRole.ADMIN)
    free_lessons.readable(db, user, [x.target_key])
    return x


@open_router.get("", response_model=list[VideoOut])
def published(user: Viewer, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    return svc.published(db, free_lessons.readable(db, user, [k[:160] for k in key]))


@open_router.get("/{vid}/url", response_model=VideoUrl)
def video_url(vid: uuid.UUID, user: Viewer, db: DbSession):
    """Tautan putar bertanda tangan. Bucket tetap private, hak akses diperiksa di sini."""
    return VideoUrl(url=svc.url(_open(db, user, vid)), expires_in=svc.URL_TTL)


@open_router.post("/{vid}/subtitles", response_model=SubtitlesOut)
@limiter.limit("60/minute")
def video_subtitles(request: Request, vid: uuid.UUID, body: SubtitleIn, user: Viewer, db: DbSession):
    """Subtitle dalam bahasa pilihan siswa (docs/102). Suara dan papan tidak berubah."""
    x = _open(db, user, vid)
    texts = [c["text"] for c in x.captions if not c.get("note")]
    if free_lessons.is_guest(user):
        return subtitles.stored(db, "video", x.id, texts, body.lang)
    return subtitles.get(db, user, "video", x.id, x.title, texts, body.lang, spoken_script.sure(x))


@open_router.post("/{vid}/dub", response_model=DubOut)
@limiter.limit("60/minute")
def video_dub(request: Request, vid: uuid.UUID, body: DubIn, user: Viewer, db: DbSession):
    """Suara penjelasan dalam bahasa pilihan siswa (docs/103). Videonya tetap sama."""
    x = _open(db, user, vid)
    if free_lessons.is_guest(user):
        return dubbing.stored(db, x, body.lang)
    return dubbing.get(db, user, x, body.lang, retry=body.retry)


@open_router.get("/{vid}/dub/{digest}")
def local_dub(vid: uuid.UUID, digest: Annotated[str, Path(pattern="^[0-9a-f]{64}$")], user: Viewer, db: DbSession):
    """Hanya development (storage lokal)."""
    _open(db, user, vid)
    return _file(dubbing.key_of(digest), "audio/mpeg")


@open_router.get("/{vid}/file")
def local_file(vid: uuid.UUID, user: Viewer, db: DbSession):
    """Hanya development (storage lokal)."""
    x = _open(db, user, vid)
    if x.storage_backend != "local":
        raise HTTPException(404, {"code": "not_found", "message": "Tidak ditemukan"})
    return FileResponse(get_storage("local").path_of(x.video_key), media_type="video/mp4")


@admin_router.get("", response_model=list[VideoItem])
def list_videos(admin: AdminUser, db: DbSession, background: BackgroundTasks, key: str | None = Query(default=None, max_length=160)):
    board_assistant.land(db)
    out = svc.list_admin(db, key)
    for vid in spoken_script.todo(db):
        background.add_task(spoken_script.later, vid)
    for vid in board.outdated(db):
        background.add_task(board.renew_later, vid)
    for vid in board_points.todo(db):
        background.add_task(board_points.later, vid)
    for vid in board_assistant.outdated(db, admin):
        background.add_task(board_assistant.settle, vid)
    gestures.ensure(db)
    return out


@admin_router.post("", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def register(request: Request, body: VideoIn, admin: AdminUser, db: DbSession):
    x = svc.register(db, admin, body.key, body.lang, body.material, body.pathname, body.filename, body.assistant)
    db.commit()
    svc.dispatch(db, x)
    return svc.admin_out(db, admin, x)


@admin_router.post("/draft", response_model=VideoAdminOut)
def draft(body: DraftIn, admin: AdminUser, db: DbSession):
    """Naskah per bagian untuk materi dan bahasa ini. Dibuat bila belum ada."""
    x = svc.draft(db, admin, body.key, body.lang, body.material, body.book)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.get("/ready-script", response_model=ReadyScript | None)
def ready_script(key: str, admin: AdminUser, db: DbSession):
    """Naskah dari buku kurikulum, tampil begitu polanya dipilih. Tidak membuat apa pun dan tidak memakai saldo."""
    return svc.ready(db, admin, key)


@admin_router.put("/{vid}/script", response_model=VideoAdminOut)
def save_script(vid: uuid.UUID, body: ScriptIn, admin: AdminUser, db: DbSession):
    x = svc.save_script(db, admin, vid, body)
    db.commit()
    return svc.admin_out(db, admin, x)


# Membuat video dari MANABI lewat HeyGen (docs/82)

@admin_router.get("/voices", response_model=VoicesOut)
def list_voices(admin: AdminUser):
    """Suara klon di akun HeyGen. Tidak memakai saldo."""
    return video_maker.voices()


@admin_router.get("/avatars", response_model=AvatarsOut)
def list_avatars(admin: AdminUser):
    """Avatar di akun HeyGen yang gerakannya bisa diarahkan. Tidak memakai saldo."""
    return video_maker.avatars()


@admin_router.get("/bases", response_model=list[BaseOut])
def list_bases(admin: AdminUser, db: DbSession, repair: uuid.UUID | None = None):
    """Video HeyGen asli yang gerakannya bisa dipakai lagi. repair = versi perbaikan gestur, supaya gerakannya sendiri tidak ditawarkan."""
    return video_maker.bases(db, repair)


@admin_router.get("/{vid}/track-url", response_model=VideoUrl)
def track_url(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    """Suara seluruh naskah, untuk didengarkan sebelum membuat video."""
    return VideoUrl(url=video_maker.file_url(*video_maker.track_response(db, vid), f"{vid}/track-file"), expires_in=svc.URL_TTL)


@admin_router.get("/{vid}/sample-url", response_model=VideoUrl)
def sample_url(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return VideoUrl(url=video_maker.file_url(*video_maker.sample_response(db, vid), f"{vid}/sample-file"), expires_in=svc.URL_TTL)


def _file(key: str, mime: str):
    """Hanya development (storage lokal)."""
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(404, {"code": "not_found", "message": "Tidak ditemukan"})
    return FileResponse(get_storage("local").path_of(key), media_type=mime)


@admin_router.get("/{vid}/download", response_model=DownloadOut)
def download(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    """Alamat unduhan video Sensei, atau state making selama berkasnya dibuatkan AI Worker (docs/99)."""
    return video_download.out(svc.get(db, vid))


@admin_router.get("/{vid}/download-board", response_model=DownloadOut)
def download_board(vid: uuid.UUID, admin: AdminUser, db: DbSession, look: str = Query(default="", max_length=60)):
    """Video lengkap dengan papan (docs/101). look = versi tampilan papan, supaya papan yang berubah dibuatkan video baru."""
    x = svc.get(db, vid)
    return video_download.board(x, look, pattern_tips.live(db, [x.target_key]).get(x.target_key))


@admin_router.get("/{vid}/download-file")
def download_file(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    key, mime, name = video_download.local_file(svc.get(db, vid))
    return FileResponse(get_storage("local").path_of(key), media_type=mime, filename=name)


@admin_router.get("/{vid}/base-file")
def base_file(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return _file(*video_maker.base_response(db, vid))


@admin_router.get("/{vid}/track-file")
def track_file(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return _file(*video_maker.track_response(db, vid))


@admin_router.get("/{vid}/sample-file")
def sample_file(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    return _file(*video_maker.sample_response(db, vid))


@admin_router.post("/{vid}/write", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def write_script(request: Request, vid: uuid.UUID, body: WriteIn, admin: AdminUser, db: DbSession):
    x = video_maker.write(db, admin, vid, body)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/style", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def style_script(request: Request, vid: uuid.UUID, body: StyleIn, admin: AdminUser, db: DbSession):
    """Beri tag nada, gestur, dan jeda sesuai gaya (docs/86). Kalimatnya tidak berubah."""
    x = video_maker.style(db, admin, vid, body)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/track-audio", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def own_track(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession, file: UploadFile = File(...)):
    """Suara rekaman sendiri, sudah diubah browser menjadi WAV."""
    data = file.file.read(OWN_VOICE_MB * 1024 * 1024 + 1)
    if len(data) > OWN_VOICE_MB * 1024 * 1024:
        raise HTTPException(413, {"code": "file_too_large", "message": f"Ukuran suara maksimal {OWN_VOICE_MB} MB"})
    return svc.admin_out(db, admin, video_maker.own_track(db, admin, vid, data))


@admin_router.post("/{vid}/sample", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("10/minute")
def make_sample(request: Request, vid: uuid.UUID, body: TrackIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Contoh satu kalimat dengan suara yang sama dengan video HeyGen. Memakai sedikit saldo."""
    x = video_maker.start_sample(db, vid, body.voice or "")
    background.add_task(video_maker.make_sample, vid)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/track", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def make_track(request: Request, vid: uuid.UUID, body: TrackIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Buat suara seluruh naskah. Suara klon HeyGen memakai sedikit saldo, suara MANABI tidak."""
    x = video_maker.start_track(db, admin, vid, body.voice)
    background.add_task(video_maker.make_track, vid)
    return svc.admin_out(db, admin, x)


@admin_router.get("/{vid}/price", response_model=PriceOut)
@limiter.limit("60/minute")
def price(request: Request, vid: uuid.UUID, mode: MakeMode, admin: AdminUser, db: DbSession, voice: str | None = Query(default=None, min_length=1, max_length=128, description="Diisi untuk video satu proses (docs/97)")):
    return video_maker.price(db, vid, mode, voice)


@admin_router.post("/{vid}/make", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("10/minute")
def make(request: Request, vid: uuid.UUID, body: MakeIn, admin: AdminUser, db: DbSession):
    """Buat videonya. Saldo API HeyGen terpakai mulai dari sini."""
    x = video_maker.make(db, admin, vid, body)
    db.commit()
    if video_maker.state(x) == "base":
        svc.dispatch(db, x)
    else:  # avatar HeyGen tidak memerlukan video dasar
        video_maker.kick(vid)
    return svc.admin_out(db, admin, x)


@admin_router.post("/upload", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
async def upload_local(admin: AdminUser, db: DbSession, file: UploadFile = File(...), key: str = Form(pattern=KEY_RE),
                       lang: Lang = Form(...), material: str | None = Form(default=None, max_length=60000), assistant: bool = Form(default=False)):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(400, {"code": "use_blob_upload", "message": "Di server ini video diunggah langsung ke object storage"})
    data = await file.read(VIDEO_MAX_MB * 1024 * 1024 + 1)
    if len(data) > VIDEO_MAX_MB * 1024 * 1024:
        raise HTTPException(413, {"code": "file_too_large", "message": f"Ukuran video maksimal {VIDEO_MAX_MB} MB"})
    x = svc.register_local(db, admin, key, lang, MaterialIn.model_validate_json(material) if material else None, file.filename or "video.mp4", data, assistant)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.get("/{vid}", response_model=VideoAdminOut)
def get_video(vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    x = svc.get(db, vid)
    svc.ensure(db, x)
    board.ensure(db, x)
    if board_assistant.todo(db, x):
        background.add_task(board_assistant.settle, vid)
    return svc.admin_out(db, admin, x)


@admin_router.patch("/{vid}", response_model=VideoAdminOut)
def edit(vid: uuid.UUID, body: VideoPatch, admin: AdminUser, db: DbSession):
    x = svc.update(db, admin, vid, body)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/approve", response_model=VideoAdminOut)
def approve(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.approve(db, admin, vid)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/reject", response_model=VideoAdminOut)
def reject(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.reject(db, admin, vid)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/retry", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def retry(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.retry(db, admin, vid)
    db.commit()
    svc.dispatch(db, x)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/fix", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def fix(request: Request, vid: uuid.UUID, body: FixIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Perbaiki kalimat yang salah tanpa render ulang di HeyGen. Hasilnya versi baru yang harus disetujui (docs/70)."""
    x = svc.fix(db, admin, vid, body)
    db.commit()
    background.add_task(svc.send_fix, x.id)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/repair", response_model=VideoAdminOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def repair(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession):
    """Siapkan penggantian gerakan untuk video yang gestur tangannya kaku. Belum memakai saldo HeyGen (docs/95)."""
    return svc.admin_out(db, admin, video_maker.repair(db, admin, vid))


@admin_router.post("/{vid}/closing", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def fix_closing(request: Request, vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Ganti ucapan penutup yang terulang atau tersendat dengan salam penutup resmi. Hasilnya versi baru yang harus disetujui."""
    x = svc.fix_closing(db, admin, vid)
    db.commit()
    background.add_task(svc.send_fix, x.id)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/material", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def fill_material(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession):
    """Isi materi pola yang masih kosong dari ucapan video (AI). Dipakai bila pengisian otomatis gagal."""
    x = svc.get(db, vid)
    svc.fill_material(db, x)
    db.commit()
    return svc.admin_out(db, admin, x)


def _attached(db, admin, background: BackgroundTasks, x, old: list[str]) -> VideoAdminOut:
    backend = x.board_material["backend"]
    db.commit()
    svc._remove(backend, *old)
    background.add_task(board.read_later, x.id)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/board-material", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def attach_board_material(request: Request, vid: uuid.UUID, body: BoardMaterialIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Berkas materi untuk papan video ini (docs/75), sudah diunggah browser ke object storage (/uploads/presign, scope board)."""
    return _attached(db, admin, background, *board.attach(db, admin, vid, body.pathname, board.clean_name(body.filename)))


@admin_router.post("/{vid}/board-material/upload", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
def upload_board_material(vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession, file: UploadFile = File(...)):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(400, {"code": "use_blob_upload", "message": "Di server ini berkas diunggah langsung ke object storage"})
    data = file.file.read(board.MAX_MB * 1024 * 1024 + 1)
    if not 0 < len(data) <= board.MAX_MB * 1024 * 1024:
        raise HTTPException(413, {"code": "file_too_large", "message": f"Ukuran berkas materi maksimal {board.MAX_MB} MB dan tidak boleh kosong"})
    return _attached(db, admin, background, *board.attach_local(db, admin, vid, board.clean_name(file.filename or ""), data))


@admin_router.post("/{vid}/board-material/sync", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def sync_board_material(request: Request, vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Susun ulang papan dari berkas materi yang sama."""
    x = board.sync(db, admin, vid)
    db.commit()
    background.add_task(board.notes_later, vid)
    background.add_task(board_points.later, vid)
    return svc.admin_out(db, admin, x)


@admin_router.delete("/{vid}/board-material", response_model=VideoAdminOut)
def detach_board_material(vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    x, backend, old = board.detach(db, admin, vid)
    db.commit()
    background.add_task(board_points.later, vid)
    svc._remove(backend, *old)
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/assistant", response_model=VideoAdminOut, status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("20/minute")
def write_board(request: Request, vid: uuid.UUID, body: BoardAiIn, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """AI assistant for smartboard (docs/89): papan ditulis AI dari ucapan video. Video tayang hanya mendapat usulan."""
    x = board_assistant.start(db, admin, vid, body.request)
    db.commit()
    background.add_task(board_assistant.settle, vid)  # video yang belum selesai diproses dikerjakan setelah ucapannya terbaca
    return svc.admin_out(db, admin, x)


@admin_router.delete("/{vid}/assistant", response_model=VideoAdminOut)
def undo_board(vid: uuid.UUID, background: BackgroundTasks, admin: AdminUser, db: DbSession):
    """Kembalikan papan sebelum ditulis AI, atau buang usulannya."""
    x = board_assistant.undo(db, admin, vid)
    db.commit()
    background.add_task(board_points.later, vid)
    return svc.admin_out(db, admin, x)


# Naskah acuan untuk subtitle dan sulih suara (docs/104)

@admin_router.post("/spoken/apply", response_model=SpokenAll)
def apply_all_spoken(admin: AdminUser, db: DbSession):
    """Pasang teks ucapan yang benar di semua video yang menunggu."""
    n = spoken_script.accept_all(db, admin)
    db.commit()
    return SpokenAll(videos=n)


@admin_router.put("/{vid}/spoken", response_model=VideoAdminOut)
def paste_spoken(vid: uuid.UUID, body: SpokenIn, admin: AdminUser, db: DbSession):
    x = spoken_script.paste(db, admin, vid, body.text)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/spoken/find", response_model=VideoAdminOut)
@limiter.limit("20/minute")
def find_spoken(request: Request, vid: uuid.UUID, admin: AdminUser, db: DbSession):
    """Baca naskahnya dari akun HeyGen. Tidak memakai saldo."""
    x = spoken_script.look(db, admin, vid)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/{vid}/spoken/apply", response_model=VideoAdminOut)
def apply_spoken(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = spoken_script.accept(db, admin, vid)
    db.commit()
    return svc.admin_out(db, admin, x)


@admin_router.post("/voice")
@limiter.limit("60/minute")
def preview_voice(request: Request, body: VoiceIn, admin: AdminUser):
    """Dengarkan suara pengganti sebelum dipasang di video."""
    try:
        return Response(content=speech.narrate(body.text, svc.voice_lang(body.text, body.lang))[0], media_type="audio/mpeg", headers={"cache-control": "no-store"})
    except (tts.TTSUnavailable, ValueError) as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e


@admin_router.delete("/{vid}", status_code=status.HTTP_204_NO_CONTENT)
def delete(vid: uuid.UUID, admin: AdminUser, db: DbSession):
    files = svc.delete(db, admin, vid)
    db.commit()
    svc._remove(*files)  # setelah barisnya benar-benar terhapus
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@internal_router.post("/{vid}/start")
def start(vid: uuid.UUID, body: RunIn, db: DbSession):
    out = svc.job(db, vid, body.run)
    db.commit()
    return out


@internal_router.post("/{vid}/progress")
def progress(vid: uuid.UUID, body: ProgressIn, db: DbSession):
    svc.running(db, vid, body.run).progress = body.progress
    db.commit()
    return {"ok": True}


@internal_router.post("/{vid}/done")
def done(vid: uuid.UUID, body: DoneIn, background: BackgroundTasks, db: DbSession):
    x = svc.running(db, vid, body.run)
    before = x.video_key
    svc.finish(db, x, body)
    if x.video_key != before:
        x.framing = None  # gambarnya baru, dibaca lagi oleh services/framing.py
    making, current = video_maker.active(x), x.look >= svc.LOOK
    db.commit()
    if making:  # video dasarnya siap, sekarang giliran HeyGen
        video_maker.kick(vid)
        return {"ok": True}
    background.add_task(spoken_script.later, vid)  # lebih dulu, supaya papan dan materinya ditulis dari ucapan yang benar
    background.add_task(board.settle, vid)
    if current:  # worker sudah versi baru: lanjut ke video lama berikutnya tanpa menunggu Add Material dibuka lagi (docs/87)
        svc.refresh_old(db)
    return {"ok": True}


@internal_router.post("/{vid}/failed")
def failed(vid: uuid.UUID, body: FailedIn, db: DbSession):
    svc.fail(svc.running(db, vid, body.run), body.message)
    db.commit()
    svc.refresh_old(db)
    return {"ok": True}


# Kode gestur dan ekspresi (docs/83)
@internal_router.post("/{vid}/gestures/start")
def gestures_start(vid: uuid.UUID, body: RunIn, db: DbSession):
    out = gestures.start(db, vid, body.run)
    db.commit()
    return out


@internal_router.post("/{vid}/gestures/done")
def gestures_done(vid: uuid.UUID, body: GesturesDoneIn, db: DbSession):
    gestures.done(db, vid, body)
    db.commit()
    gestures.ensure(db)  # lanjut ke video berikutnya
    return {"ok": True}


@internal_router.post("/{vid}/gestures/failed")
def gestures_failed(vid: uuid.UUID, body: FailedIn, db: DbSession):
    gestures.failed(db, vid, body.run, body.message)
    db.commit()
    gestures.ensure(db)
    return {"ok": True}


# OCR berkas materi papan (docs/75). Bentuk pesannya sama dengan OCR dokumen, supaya worker memakai pekerjaan yang sama
@internal_router.post("/board/{vid}/start")
def board_start(vid: uuid.UUID, body: OcrStartIn, db: DbSession):
    out = board.ocr_job(db, vid, body.run)
    db.commit()
    return out


@internal_router.post("/board/{vid}/page")
def board_page(vid: uuid.UUID, body: OcrPageIn, background: BackgroundTasks, db: DbSession):
    finished = board.ocr_page(db, vid, body.run, body.index, body.text, body.error)
    db.commit()
    if finished:
        background.add_task(board.settle, vid)
    return {"ok": True, "cancel": False}


@internal_router.post("/board/{vid}/failed")
def board_failed(vid: uuid.UUID, body: OcrFailedIn, background: BackgroundTasks, db: DbSession):
    board.ocr_failed(db, vid, body.run, body.message)
    db.commit()
    background.add_task(board.settle, vid)
    return {"ok": True}
