"""Pengaturan tampilan situs untuk semua pengunjung. Dibaca publik, diubah hanya akun official (role admin).

Saat ini: warna dasar landing page "/" (user 2026-12-21): "warm" (krem, bawaan) atau "white".
"""
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.api.deps import AdminUser, DbSession
from app.core.rate_limit import limiter
from app.models import SiteSetting
from app.services import audit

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
