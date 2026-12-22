import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.explainer import Issue, TargetIn

Lang = Literal["id", "ja", "en"]
BoardKind = Literal["opening", "closing", "intro", "pattern", "example", "compare", "points", "question", "arrange", "answer", "summary"]


class VideoIn(TargetIn):
    """Daftarkan video yang sudah diunggah browser langsung ke object storage (/uploads/presign, scope media)."""
    lang: Lang
    pathname: str = Field(min_length=1, max_length=512)
    filename: str = Field(min_length=1, max_length=255)


class DraftIn(TargetIn):
    lang: Lang


class Part(BaseModel):
    """Satu bagian: jenis papan dan ucapannya. Satu teks ini untuk HeyGen dan untuk papan."""
    kind: BoardKind
    ref: int | None = Field(default=None, ge=1, le=50)
    focus_option: int | None = Field(default=None, ge=1, le=10)
    order: list[int] = Field(default_factory=list, max_length=10)


class ScriptPart(Part):
    text: str = Field(default="", max_length=3000)


class ScriptIn(BaseModel):
    parts: list[ScriptPart] = Field(min_length=1, max_length=80)


class VideoScene(Part):
    start: float = Field(ge=0, le=3600)
    checked: bool = Field(default=False, description="Admin sudah mendengarkan dan memastikan ucapan sama dengan papan")


class CaptionIn(BaseModel):
    start: float = Field(ge=0, le=3600)
    end: float = Field(ge=0, le=3600)
    text: str = Field(default="", max_length=600)


class VideoPatch(BaseModel):
    scenes: list[VideoScene] = Field(min_length=1, max_length=80)
    captions: list[CaptionIn] = Field(default_factory=list, max_length=600)
    publish: bool = False


class VideoOut(BaseModel):
    """Yang diterima siswa: hanya video approved."""
    id: uuid.UUID
    key: str
    title: str
    lang: Lang
    source: dict
    scenes: list[dict]
    captions: list[dict]
    width: int | None
    height: int | None
    duration: float | None
    keyed: bool


class Match(BaseModel):
    """Kecocokan ucapan video dengan teks di papan untuk satu bagian. score kosong = tidak ada yang terdengar."""
    score: int | None
    heard: str


class VideoAdminOut(VideoOut):
    script: list[dict]
    heard: list[dict]
    match: list[Match]
    status: str
    filename: str
    size_bytes: int
    progress: int
    error: str | None
    issues: list[Issue]
    stale: bool
    created_at: datetime


class VideoItem(BaseModel):
    id: uuid.UUID
    key: str
    title: str
    lang: Lang
    status: str
    progress: int
    created_at: datetime


class VideoUrl(BaseModel):
    url: str
    expires_in: int


class RunIn(BaseModel):
    run: int = Field(ge=1)


class ProgressIn(RunIn):
    progress: int = Field(ge=0, le=100)


class DoneIn(RunIn):
    width: int = Field(gt=0, le=4096)
    height: int = Field(gt=0, le=4096)
    duration: float = Field(gt=0, le=3600)
    keyed: bool
    segments: list[CaptionIn] = Field(max_length=2000)


class FailedIn(RunIn):
    message: str = Field(max_length=500)
