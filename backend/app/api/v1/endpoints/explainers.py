"""Video pembahasan マナビ先生 (docs/60). Siswa: hanya membaca naskah approved. Admin: buat, tinjau, setujui."""
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request, Response, status

from app.api.deps import AdminUser, CurrentUser, DbSession, Viewer
from app.core.rate_limit import limiter
from app.schemas.explainer import (
    AdminItem, AdminOut, AudioProgress, GenerateIn, LessonOut, MaterialKind, MaterialList, PatchIn, JftShareIn, JftShareOut, PatternChoice, PatternIn, PatternOut,
    PatternSuggestIn, PlayerOut, Program, RejectIn, SourceOut, TargetIn, TopicDraftOut, TopicIn, TopicKind, TopicOut, TopicSuggestIn,
    WatchableOut,
)
from app.schemas.grammar import AssistOut
from app.schemas.lesson_board import BoardIn, BoardOut
from app.schemas.pattern_tip import TipShown
from app.schemas.subtitle import SubtitleIn, SubtitlesOut
from app.models.enums import UserRole
from app.services import explainer_service as svc
from app.services import free_lessons, lesson_board, lesson_material, lesson_pattern, pattern_tips, speech, subtitles, tts
from app.services.explainer_frame import framed

router = APIRouter(prefix="/study/explainers", tags=["explainers"])
# Tanpa gerbang siswa: tamu hanya mendapat materi contoh, diperiksa free_lessons di setiap endpoint (docs/166)
open_router = APIRouter(prefix="/study/explainers", tags=["explainers"])
admin_router = APIRouter(prefix="/admin/explainers", tags=["explainers"])


@open_router.get("", response_model=list[PlayerOut])
def published(user: Viewer, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    return svc.published(db, free_lessons.readable(db, user, [k[:160] for k in key]))


@open_router.get("/version")
def version(user: Viewer, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    """Dibaca pemutar tiap beberapa detik: berubah = ada narasi yang baru disimpan atau disetujui."""
    return {"version": svc.version(db, free_lessons.readable(db, user, [k[:160] for k in key]))}


@open_router.get("/free", response_model=list[str])
def free_materials(db: DbSession):
    """Kunci materi contoh yang terbuka untuk semua orang (docs/166)."""
    return sorted(free_lessons.keys(db))


@open_router.get("/watchable", response_model=WatchableOut)
def watchable(user: Viewer, db: DbSession, kind: Annotated[str, Query(pattern="^(grammar|kanji|vocab|lesson|choukai)$")]):
    """Materi yang sudah punya pembahasan tayang, untuk memilih pelajaran saat kelas dibuka dari menu (docs/160)."""
    out = svc.watchable(db, kind)
    if free_lessons.is_guest(user):
        free = free_lessons.keys(db)
        out = WatchableOut(videos=[k for k in out.videos if k in free], boards=[k for k in out.boards if k in free])
    return out


@open_router.get("/boards", response_model=list[BoardOut])
def boards(user: Viewer, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    """Papan pelajaran yang disusun akun official (docs/149)."""
    return lesson_board.boards(db, free_lessons.readable(db, user, [k[:160] for k in key]))


@open_router.get("/tips", response_model=list[TipShown])
def tips(user: Viewer, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    """コツ pola yang sudah disetujui akun official (docs/153)."""
    return pattern_tips.shown(db, free_lessons.readable(db, user, [k[:160] for k in key]))


@admin_router.put("/boards", response_model=BoardOut)
def save_board(body: BoardIn, user: AdminUser, db: DbSession):
    out = lesson_board.save(db, user.id, body)
    db.commit()
    return out


@admin_router.delete("/boards", status_code=status.HTTP_204_NO_CONTENT)
def reset_board(key: Annotated[str, Query(max_length=160)], user: AdminUser, db: DbSession):
    """Kembali ke papan awal dari data pelajaran."""
    lesson_board.reset(db, key)
    db.commit()


@router.get("/lessons", response_model=list[LessonOut])
def lessons(user: CurrentUser, db: DbSession, program: Program | None = None, kind: Annotated[list[TopicKind], Query(max_length=5)] = []):  # noqa: B006
    """Materi Sensei yang sudah tayang: materi tulisan guru dan kosakata."""
    return lesson_material.lessons(db, user, program, list(kind))


@open_router.get("/{eid}/audio/{scene}")
@limiter.limit("240/minute")
def scene_audio(request: Request, eid: uuid.UUID, scene: int, user: Viewer, db: DbSession,
                lang: Literal["id", "ja", "en"] = "id", voice: Literal["male", "female"] = "male"):
    """Suara satu adegan (MP3). Siswa: hanya naskah yang tayang. Dibuat sekali, lalu selalu dari penyimpanan."""
    if free_lessons.is_guest(user):
        free_lessons.readable(db, user, [svc.playable(db, eid, admin=False).target_key])
    text, lang = svc.scene_text(db, eid, scene, lang, admin=user.role == UserRole.ADMIN)
    db.close()  # sintesis bisa belasan detik, koneksi database jangan ditahan
    try:
        want = speech.narrator() if voice == "male" else voice  # suara resmi menggantikan suara laki-laki server
        data, used = speech.narrate(text, lang, want)
    except tts.TTSUnavailable as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e
    return Response(content=data, media_type="audio/mpeg", headers={"cache-control": "private, max-age=86400" if used == want else "no-store"})


@open_router.post("/{eid}/subtitles", response_model=SubtitlesOut)
@limiter.limit("60/minute")
def script_subtitles(request: Request, eid: uuid.UUID, body: SubtitleIn, user: Viewer, db: DbSession):
    """Subtitle papan bersuara dalam bahasa di luar naskahnya, diterjemahkan dari teks Indonesia (docs/102)."""
    x = svc.playable(db, eid, admin=user.role == UserRole.ADMIN)
    free_lessons.readable(db, user, [x.target_key])
    texts = [s["say"]["id"] for s in framed(x.scenes)]
    if free_lessons.is_guest(user):
        return subtitles.stored(db, "script", x.id, texts, body.lang)
    return subtitles.get(db, user, "script", x.id, x.title, texts, body.lang)


@admin_router.get("", response_model=list[AdminItem])
def list_scripts(admin: AdminUser, db: DbSession, key: str | None = Query(default=None, max_length=160)):
    out = svc.list_admin(db, admin, key)
    db.commit()
    return out


@admin_router.post("/source", response_model=SourceOut)
def preview_source(body: TargetIn, admin: AdminUser, db: DbSession):
    """Materi dan soal yang akan dipakai naskah, tanpa memanggil AI."""
    s = svc.build_source(db, admin, body.key, body.material, allow_empty=True)
    return SourceOut(key=body.key, source=s, warnings=svc.source_warnings(s))


@admin_router.get("/materials", response_model=MaterialList)
def material_choices(admin: AdminUser, db: DbSession, kind: MaterialKind, program: Program = "jlpt", level: Annotated[int, Query(ge=1, le=5)] = 5,
                     category: Annotated[str | None, Query(max_length=24)] = None, q: Annotated[str, Query(max_length=64)] = ""):
    """Materi yang bisa dipilih untuk satu jenis dan level (docs/81)."""
    return lesson_material.choices(db, admin, program, kind, level, category, q)


@admin_router.post("/topics/suggest", response_model=TopicDraftOut)
@limiter.limit("20/minute")
def suggest_topic(request: Request, body: TopicSuggestIn, admin: AdminUser, db: DbSession):
    """Draf isi materi dari judulnya. Belum disimpan."""
    out = lesson_material.suggest(db, admin, body)
    db.commit()  # catatan pemakaian token
    return out


@admin_router.post("/topics", response_model=TopicOut)
def save_topic(body: TopicIn, admin: AdminUser, db: DbSession):
    out = lesson_material.save(db, admin, body)
    db.commit()
    return out


@admin_router.get("/topics/{tid}", response_model=TopicOut)
def get_topic(tid: uuid.UUID, admin: AdminUser, db: DbSession):
    return lesson_material.out(lesson_material.get(db, tid))


@admin_router.put("/topics/{tid}", response_model=TopicOut)
def edit_topic(tid: uuid.UUID, body: TopicIn, admin: AdminUser, db: DbSession):
    out = lesson_material.edit(db, admin, tid, body)
    db.commit()
    return out


@admin_router.delete("/topics/{tid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(tid: uuid.UUID, admin: AdminUser, db: DbSession):
    lesson_material.delete(db, admin, tid)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@admin_router.get("/patterns", response_model=list[PatternChoice])
def pattern_choices(admin: AdminUser, db: DbSession, program: Literal["jlpt", "jft"] = "jlpt", level: Annotated[int, Query(ge=1, le=5)] = 5,
                    keep: uuid.UUID | None = None):
    """Daftar pola satu level untuk dipilih, sama dengan kelas Grammar (docs/147). keep = pola yang sedang dibuka, tetap ada di daftar."""
    return lesson_pattern.choices(db, admin, program, level, keep)


@admin_router.post("/patterns/suggest", response_model=AssistOut)
@limiter.limit("20/minute")
def suggest_pattern(request: Request, body: PatternSuggestIn, admin: AdminUser, db: DbSession):
    """Draf materi untuk pola baru: arti, rumus, penjelasan, contoh. Belum disimpan."""
    out = lesson_pattern.suggest(db, admin, body)
    db.commit()  # catatan pemakaian token
    return out


@admin_router.post("/patterns", response_model=PatternOut)
def save_pattern(body: PatternIn, admin: AdminUser, db: DbSession):
    """Simpan pola baru untuk semua siswa di program dan level yang dipilih."""
    out = lesson_pattern.save(db, admin, body)
    db.commit()
    return out


@admin_router.post("/jft-patterns", response_model=JftShareOut)
def share_patterns(body: JftShareIn, admin: AdminUser, db: DbSession):
    """Pola kelas JLPT yang dipakai juga di kelas Grammar JFT, dengan video yang sama (docs/190)."""
    out = JftShareOut(changed=lesson_pattern.share(db, admin, body))
    db.commit()
    return out


@admin_router.put("/patterns/{gid}", response_model=PatternOut)
def edit_pattern(gid: uuid.UUID, body: PatternIn, admin: AdminUser, db: DbSession):
    out = lesson_pattern.edit(db, admin, gid, body)
    db.commit()
    return out


@admin_router.delete("/patterns/{gid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pattern(gid: uuid.UUID, admin: AdminUser, db: DbSession):
    lesson_pattern.delete(db, admin, gid)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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


@admin_router.get("/{eid}/audio", response_model=AudioProgress)
def audio_progress(eid: uuid.UUID, admin: AdminUser, db: DbSession):
    scenes = framed(svc._get(db, eid).scenes)
    db.close()
    return speech.progress(scenes)


@admin_router.patch("/{eid}", response_model=AdminOut)
def edit_script(eid: uuid.UUID, body: PatchIn, admin: AdminUser, db: DbSession):
    x = svc.update(db, admin, eid, body.scenes, body.publish)
    db.commit()
    speech.prepare(framed(x.scenes), urgent=True)  # hanya ucapan yang berubah yang dibuat ulang
    return svc.admin_out(db, admin, x)


@admin_router.post("/{eid}/approve", response_model=AdminOut)
def approve(eid: uuid.UUID, admin: AdminUser, db: DbSession):
    x = svc.approve(db, admin, eid)
    db.commit()
    speech.prepare(framed(x.scenes), urgent=True)  # naskah lama yang disetujui juga punya suara siap pakai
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
