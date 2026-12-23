"""Video pembahasan マナビ先生 (docs/60). Siswa: hanya membaca naskah approved. Admin: buat, tinjau, setujui."""
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Request, Response, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.rate_limit import limiter
from app.schemas.explainer import (
    AdminItem, AdminOut, AudioProgress, GenerateIn, PatchIn, PatternChoice, PatternIn, PatternOut, PatternSuggestIn, PlayerOut,
    RejectIn, SourceOut, TargetIn,
)
from app.schemas.grammar import AssistOut
from app.models.enums import UserRole
from app.services import explainer_service as svc
from app.services import lesson_pattern, speech, tts
from app.services.explainer_frame import framed

router = APIRouter(prefix="/study/explainers", tags=["explainers"])
admin_router = APIRouter(prefix="/admin/explainers", tags=["explainers"])


@router.get("", response_model=list[PlayerOut])
def published(user: CurrentUser, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    return svc.published(db, [k[:160] for k in key])


@router.get("/version")
def version(user: CurrentUser, db: DbSession, key: Annotated[list[str], Query(min_length=1, max_length=20)]):
    """Dibaca pemutar tiap beberapa detik: berubah = ada narasi yang baru disimpan atau disetujui."""
    return {"version": svc.version(db, [k[:160] for k in key])}


@router.get("/{eid}/audio/{scene}")
@limiter.limit("240/minute")
def scene_audio(request: Request, eid: uuid.UUID, scene: int, user: CurrentUser, db: DbSession,
                lang: Literal["id", "ja", "en"] = "id", voice: Literal["male", "female"] = "male"):
    """Suara satu adegan (MP3). Siswa: hanya naskah yang tayang. Dibuat sekali, lalu selalu dari penyimpanan."""
    text, lang = svc.scene_text(db, eid, scene, lang, admin=user.role == UserRole.ADMIN)
    db.close()  # sintesis bisa belasan detik, koneksi database jangan ditahan
    try:
        data = speech.render(text, lang, voice)
    except tts.TTSUnavailable as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e
    return Response(content=data, media_type="audio/mpeg", headers={"cache-control": "private, max-age=86400"})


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


@admin_router.get("/patterns", response_model=list[PatternChoice])
def pattern_choices(admin: AdminUser, db: DbSession, program: Literal["jlpt", "jft"] = "jlpt", level: Annotated[int, Query(ge=1, le=5)] = 5):
    """Daftar pola satu level untuk dipilih: pola yang sudah ada di database dan nama pola dari katalog JLPT."""
    return lesson_pattern.choices(db, admin, program, level)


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
