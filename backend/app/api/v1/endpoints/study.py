"""Alat baca kelas (tab Slide di semua halaman kelas): furigana, terjemahan per kalimat, Comprehensive Explanation."""
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from app.ai.study_reader import ComprehensiveExplanation
from app.api.deps import CurrentUser, DbSession, Viewer
from app.core.rate_limit import limiter
from app.services import question_lang
from app.services import study_reader as svc
from app.services import clone_voice, free_lessons, speech, tts

router = APIRouter(prefix="/study", tags=["study"])
# Tanpa gerbang siswa: tamu hanya mendapat furigana kalimat pendek, tanpa AI dan tanpa mesin suara (docs/166)
open_router = APIRouter(prefix="/study", tags=["study"])
GUEST_TEXT = 1000
Lang = Literal["id", "en", "ja", "zh", "ko", "vi", "th", "tl", "my", "km", "ne", "es"]


class ReaderIn(BaseModel):
    text: str = Field(min_length=1, max_length=svc.MAX_TEXT)
    translate: bool = False
    lang: Lang = "id"


class Token(BaseModel):
    s: str
    r: str | None = None


class Sentence(BaseModel):
    para: int
    ja: str
    tokens: list[Token]
    translation: str | None = None


class ReaderOut(BaseModel):
    sentences: list[Sentence]
    analyzer: str


class ExplainIn(BaseModel):
    text: str = Field(min_length=1, max_length=svc.MAX_TEXT)
    question_id: uuid.UUID | None = None
    lang: Lang = "id"


@open_router.post("/reader", response_model=ReaderOut)
@limiter.limit("240/minute")
def reader(request: Request, body: ReaderIn, user: Viewer, db: DbSession):
    """Kalimat + furigana (tanpa AI). translate=true menambah terjemahan per kalimat (AI, disimpan permanen untuk semua siswa)."""
    if free_lessons.is_guest(user) and (body.translate or len(body.text) > GUEST_TEXT):
        raise free_lessons.locked()
    out = svc.reader(db, user, text=body.text, translate=body.translate, lang=body.lang)
    db.commit()
    return out


class NotesIn(BaseModel):
    lang: Lang
    items: list[question_lang.Notes] = Field(min_length=1, max_length=60)


class NotesOut(BaseModel):
    items: list[question_lang.Notes | None]


@router.post("/notes", response_model=NotesOut)
@limiter.limit("240/minute")
def notes(request: Request, body: NotesIn, user: CurrentUser, db: DbSession):
    """Pembahasan soal dalam bahasa siswa (docs/208). Hanya membaca yang sudah disiapkan akun official: pengirim harus sudah memegang
    pembahasan berbahasa Indonesianya, jadi kunci tidak bisa bocor, dan AI tidak pernah dipanggil di sini."""
    return NotesOut(items=question_lang.stored(db, body.lang, body.items))


@router.post("/explain", response_model=ComprehensiveExplanation)
def explain(body: ExplainIn, user: CurrentUser, db: DbSession):
    out = svc.explain(db, user, text=body.text, question_id=body.question_id, lang=body.lang)
    db.commit()
    return out


class TTSIn(BaseModel):
    text: str = Field(min_length=1, max_length=tts.MAX_TEXT)
    voice: Literal["male", "female"] = "male"
    speed: float = Field(default=1.0, ge=0.6, le=1.5)
    lang: speech.Lang = "ja"
    level: tts.Level | None = None  # kecepatan bicara menurut level (tts.PACE)
    keep: bool = True               # False = ucapan sekali pakai seperti jawaban chat


@open_router.get("/tts/status")
def tts_status(user: Viewer):
    """Apakah suara マナビ先生 dari server (VOICEVOX) tersedia, plus kredit suara yang wajib ditampilkan."""
    st = tts.status()
    if st["available"]:
        st["languages"] = speech.languages()
        st["multi_credit"] = speech.MULTI_CREDIT
        st["narrator"] = clone_voice.CREDIT if clone_voice.official() else None
    return st


@router.post("/tts")
@limiter.limit("120/minute")
def tts_speak(request: Request, body: TTSIn, user: CurrentUser):
    """Suara satu kalimat. Gagal = 503 jujur, browser kembali ke suara perangkat."""
    try:
        if body.lang != "ja":  # kalimat bahasa siswa, kutipan Jepang di dalamnya tetap dibaca VOICEVOX
            return Response(content=speech.render(body.text, body.lang, body.voice, keep=False), media_type="audio/mpeg",
                            headers={"cache-control": "private, max-age=86400"})
        data, mime = speech.sentence(body.text, body.voice, body.speed, body.level, keep=body.keep)
    except tts.TTSUnavailable as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e
    return Response(content=data, media_type=mime, headers={"cache-control": "private, max-age=86400"})
