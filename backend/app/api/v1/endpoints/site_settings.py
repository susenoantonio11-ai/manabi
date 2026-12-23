"""Pengaturan tampilan situs untuk semua pengunjung. Dibaca publik, diubah hanya akun official (role admin).

Saat ini: warna dasar landing page "/" (user 2026-12-21): "warm" (krem, bawaan) atau "white".
"""
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.models import LessonExplainer, SiteSetting
from app.schemas.explainer_video import VoiceOut
from app.services import audit, clone_voice, heygen, speech
from app.services.explainer_frame import framed

router = APIRouter(tags=["site"])

LANDING_BG_KEY = "landing_background"
LandingBackground = Literal["warm", "white"]


class LandingThemeOut(BaseModel):
    background: LandingBackground


class LandingThemeIn(BaseModel):
    background: LandingBackground


def _landing_bg(db) -> str:
    row = db.get(SiteSetting, LANDING_BG_KEY)
    return row.value if row and row.value in ("warm", "white") else "warm"


@router.get("/site/landing-theme", response_model=LandingThemeOut)
def get_landing_theme(db: DbSession):
    """Publik (tanpa login): landing page dibuka semua pengunjung."""
    return {"background": _landing_bg(db)}


@router.put("/admin/site/landing-theme", response_model=LandingThemeOut)
@limiter.limit("20/minute")
def set_landing_theme(request: Request, body: LandingThemeIn, user: AdminUser, db: DbSession):
    row = db.get(SiteSetting, LANDING_BG_KEY)
    if row is None:
        row = SiteSetting(key=LANDING_BG_KEY, value=body.background)
        db.add(row)
    row.value = body.background
    row.updated_by = user.id
    audit.record(db, "site.landing_background_set", user_id=user.id, entity_type="site_setting",
                 entity_id=LANDING_BG_KEY, meta={"background": body.background})
    db.commit()
    return {"background": body.background}


class OfficialVoiceOut(BaseModel):
    voice: str | None = Field(description="Voice ID suara resmi, kosong = suara server MANABI")
    items: list[VoiceOut]
    note: str | None
    chars: int = Field(description="Panjang ucapan naskah pembahasan yang ada sekarang, tiga bahasa")
    cost: float = Field(description="Perkiraan dolar untuk seluruh ucapan itu, bukan angka resmi HeyGen")


class OfficialVoiceIn(BaseModel):
    voice: str | None = Field(default=None, min_length=1, max_length=64)


def _official_out(db) -> OfficialVoiceOut:
    from app.services.video_maker import voices
    row = db.get(SiteSetting, clone_voice.SETTING)
    scenes = db.scalars(select(LessonExplainer.scenes).where(LessonExplainer.status.in_(("approved", "review")))).all()
    found = voices()
    chars = sum(len(t) for s in scenes for t, _ in speech.lines(s)) + sum(len(t) for t, _ in speech.lines(framed([])))
    return OfficialVoiceOut(voice=row.value if row else None, items=[v for v in found.items if not v.same], note=found.note, chars=chars, cost=round(chars * heygen.VOICE_PRICE, 2))


@router.get("/admin/official-voice", response_model=OfficialVoiceOut)
def get_official_voice(user: AdminUser, db: DbSession):
    """Suara resmi pembahasan (docs/85). Membaca saja, tanpa saldo."""
    return _official_out(db)


@router.put("/admin/official-voice", response_model=OfficialVoiceOut)
@limiter.limit("20/minute")
def set_official_voice(request: Request, body: OfficialVoiceIn, user: AdminUser, db: DbSession):
    """Admin menyalakan atau mematikan suara resmi. Menyalakan = setuju ucapan baru memakai saldo HeyGen."""
    row = db.get(SiteSetting, clone_voice.SETTING)
    if body.voice:
        try:
            known = any(v.id == body.voice for v in heygen.voices())
        except heygen.HeyGenError as e:
            raise HTTPException(503, {"code": "heygen_voice", "message": str(e)}) from e
        if not known:
            raise HTTPException(422, {"code": "heygen_voice", "message": "Suara ini sudah tidak ada di akun HeyGen. Pilih suara lain."})
        if row is None:
            row = SiteSetting(key=clone_voice.SETTING, value=body.voice)
            db.add(row)
        row.value, row.updated_by = body.voice, user.id
    elif row is not None:
        db.delete(row)
    audit.record(db, "site.official_voice_set", user_id=user.id, entity_type="site_setting", entity_id=clone_voice.SETTING, meta={"voice": body.voice})
    db.commit()
    clone_voice.forget()
    if body.voice:  # yang sudah tayang disiapkan sekarang, supaya siswa tidak menunggu
        for s in db.scalars(select(LessonExplainer.scenes).where(LessonExplainer.status == "approved")).all():
            speech.prepare(framed(s), urgent=True)
    return _official_out(db)
