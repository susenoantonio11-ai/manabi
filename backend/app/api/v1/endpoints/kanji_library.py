"""Kanji Library per level JLPT: daftar N5-N1 (+ di luar daftar), detail, status belajar, bookmark, flashcard, kuis,
terjemahan Indonesia (AI berlabel), dan ekspor. Level = perkiraan komunitas (daftar J. Waller), bukan resmi."""
from typing import Literal

from fastapi import APIRouter, HTTPException, Path, Query, Request, Response

from app.api.deps import CurrentUser, DbSession, Viewer
from app.api.v1.endpoints.study import Lang
from app.schemas.kanji_library import (
    BookmarkIn, KanjiCard, KanjiCardList, KanjiDetailOut, KanjiOriginOut, KanjiOverview, ModuleDetail, ModuleList,
    OriginTranslateOut, PackOut, QuizOut, ReviewIn, ReviewOut, StatusIn, StudyListOut, TranslateOut,
)
from app.ai.study_reader import LANG_NAME
from app.core.rate_limit import limiter
from app.services import free_lessons, kanji_voice, tts
from app.services import kanji_library_service as svc

router = APIRouter(prefix="/kanji-library", tags=["kanji-library"])
# Tanpa gerbang siswa: tamu membaca daftar modul dan isi materi contoh saja (docs/166)
open_router = APIRouter(prefix="/kanji-library", tags=["kanji-library"])
LevelQ = Query(ge=0, le=5, description="1-5 = N1-N5, 0 = di luar daftar Waller")
Char = Path(min_length=1, max_length=1)


@router.get("/overview", response_model=KanjiOverview)
def overview(user: CurrentUser, db: DbSession):
    return svc.overview(db, user)


@router.get("/kanji", response_model=KanjiCardList)
def list_kanji(user: CurrentUser, db: DbSession, level: int = Query(default=5, ge=-1, le=5),
               q: str | None = Query(default=None, max_length=40),
               status: Literal["not_started", "learning", "mastered", "review"] | None = None,
               strokes_min: int | None = Query(default=None, ge=1, le=64), strokes_max: int | None = Query(default=None, ge=1, le=64),
               category: Literal["jouyou", "jinmeiyou", "other"] | None = None, bookmarked: bool | None = None,
               sort: Literal["frequency", "strokes", "strokes_desc"] = "frequency",
               page: int = Query(default=1, ge=1), page_size: int = Query(default=60, ge=1, le=240)):
    """level -1 = semua level (untuk pencarian global)."""
    return svc.list_kanji(db, user, level, q, status, strokes_min, strokes_max, category, bookmarked, sort, page, page_size)


@open_router.get("/kanji/{char}", response_model=KanjiDetailOut)
def detail(user: Viewer, db: DbSession, char: str = Char):
    free_lessons.kanji(db, user, char)
    return svc.detail(db, user, char)


@router.post("/kanji/{char}/status", response_model=KanjiDetailOut)
def set_status(body: StatusIn, user: CurrentUser, db: DbSession, char: str = Char):
    out = svc.set_status(db, user, char, body.status)
    db.commit()
    return out


@router.post("/kanji/{char}/bookmark", response_model=KanjiDetailOut)
def bookmark(body: BookmarkIn, user: CurrentUser, db: DbSession, char: str = Char):
    out = svc.set_bookmark(db, user, char, body.bookmarked)
    db.commit()
    return out


@router.post("/kanji/{char}/review", response_model=ReviewOut)
def review(body: ReviewIn, user: CurrentUser, db: DbSession, char: str = Char):
    """Nilai satu kanji (flashcard, kuis, atau latihan menulis). SM-2 yang sama dengan Kosakata & Kanji."""
    out = svc.review(db, user, char, body.grade)
    db.commit()
    return out


@router.get("/kanji/{char}/voice")
@limiter.limit("240/minute")
def voice(request: Request, user: CurrentUser, db: DbSession, char: str = Char):
    """Bacaan di kartu Kanji Flashcard dalam suara server (MP3). Dibuat sekali, lalu selalu dari penyimpanan."""
    text = svc.voice_text(db, char)
    db.close()  # sintesis bisa beberapa detik, koneksi database jangan ditahan
    try:
        data = kanji_voice.audio(text)
    except tts.TTSUnavailable as e:
        raise HTTPException(503, {"code": "tts_unavailable", "message": str(e)}) from e
    return Response(content=data, media_type="audio/mpeg", headers={"cache-control": "private, max-age=86400"})


@router.get("/study", response_model=StudyListOut)
def study(user: CurrentUser, db: DbSession, level: int = LevelQ,
          source: Literal["due", "new", "bookmark", "all"] = "all", limit: int = Query(default=20, ge=1, le=50),
          exclude: str = Query(default="", max_length=600, description="Kanji yang tidak perlu dikirim lagi"),
          shuffle: bool = False, pack: str | None = Query(default=None, max_length=32, description="Nama paket, mis. KJ-N1-01")):
    items, due = svc.study_list(db, user, level, source, limit, exclude, shuffle, pack)
    return StudyListOut(items=items, total_due=due)


@router.get("/packs", response_model=list[PackOut])
def packs(user: CurrentUser, db: DbSession, level: int = LevelQ, material: bool = False):
    """Paket Kanji Flashcard: 50 kanji per paket, beserta mana yang sudah pernah diingat siswa ini. material = hanya Paket Materi."""
    return svc.packs(db, user, level, material)


@router.get("/forgotten", response_model=list[KanjiCard])
def forgotten(user: CurrentUser, db: DbSession, limit: int = Query(default=4, ge=1, le=20)):
    return svc.forgotten(db, user, limit)


@router.get("/quiz", response_model=QuizOut)
def quiz(user: CurrentUser, db: DbSession, level: int = LevelQ, mode: Literal["meaning", "reading"] = "meaning",
         source: Literal["all", "wrong", "bookmark", "studied"] = "all", n: int = Query(default=10, ge=1, le=30),
         seed: int | None = None, module: int | None = Query(default=None, ge=1, le=200),
         chars: str | None = Query(default=None, max_length=50), lang: Lang = "id"):
    """module = soal dari 50 kanji satu modul (level diabaikan). chars = hanya kanji ini yang ditanyakan.
    lang = bahasa arti. Bila belum lengkap di bahasa itu, seluruh kuis memakai bahasa Inggris."""
    return svc.quiz(db, user, level, mode, source, n, seed, module, chars, lang)


@open_router.get("/modules", response_model=ModuleList)
def modules(user: Viewer, db: DbSession):
    """Kanji berlevel dikelompokkan per 50, urut mudah ke sulit (N5 -> N1, frekuensi, goresan)."""
    return svc.modules(db, user)


@open_router.get("/modules/{number}", response_model=ModuleDetail)
def module_detail(user: Viewer, db: DbSession, number: int = Path(ge=1, le=200)):
    return svc.module_detail(db, user, number)


@open_router.get("/kanji/{char}/origin", response_model=KanjiOriginOut)
def origin(user: Viewer, db: DbSession, char: str = Char):
    """Asal-usul bentuk kanji (Wiktionary Glyph origin, CC BY-SA 4.0), teks asli + nomor revisi."""
    free_lessons.kanji(db, user, char)
    return svc.origin(db, char)


@router.post("/kanji/{char}/origin/translate", response_model=OriginTranslateOut)
def origin_translate(user: CurrentUser, db: DbSession, char: str = Char,
                     lang: str = Query(default="id", pattern="^(" + "|".join(LANG_NAME) + ")$")):
    """Terjemahan AI asal-usul ke bahasa pilihan learner (berlabel AI, dibuat sekali lalu disimpan untuk semua siswa)."""
    return svc.origin_translate(db, user, char, lang)


@router.post("/translate", response_model=TranslateOut)
def translate(user: CurrentUser, db: DbSession, level: int | None = Query(default=None, ge=0, le=5),
              char: str | None = Query(default=None, min_length=1, max_length=1)):
    """Lengkapi arti Indonesia dengan AI (maksimal 20 kanji per panggilan, berlabel perlu dicek). Memakai kuota AI."""
    out = svc.translate(db, user, level, char)
    db.commit()
    return out


@router.get("/export")
def export(user: CurrentUser, db: DbSession, fmt: Literal["csv", "json"] = Query(default="csv", alias="format"),
           level: int | None = Query(default=None, ge=0, le=5)):
    body, mime = svc.export(db, level, fmt)
    name = f"manabi-kanji-{'N' + str(level) if level else 'luar-daftar' if level == 0 else 'semua'}.{fmt}"
    return Response(body, media_type=f"{mime}; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{name}"'})
