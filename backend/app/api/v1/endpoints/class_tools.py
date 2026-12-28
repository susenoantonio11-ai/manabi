"""Alat ruang Smart Classroom (docs/121): Kamus dan buku catatan siswa."""
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.ai.dictionary import MEANINGS_BATCH
from app.api.deps import CurrentUser, DbSession, Viewer
from app.api.v1.endpoints.study import Lang
from app.core.rate_limit import limiter
from app.models import ClassNote
from app.services import dictionary as svc
from app.services import meanings as meaning_svc

router = APIRouter(prefix="/study", tags=["study"])
open_router = APIRouter(prefix="/study", tags=["study"])


class Example(BaseModel):
    ja: str
    romaji: str
    en: str | None
    translation: str | None


class Word(BaseModel):
    word: str
    reading: str
    romaji: str
    pos: str
    en: list[str]
    meaning: str | None = Field(description="Arti dalam bahasa yang dipilih. Kosong = belum diterjemahkan")
    ai: bool
    example: Example | None


class WordList(BaseModel):
    items: list[Word]


class BoardIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    lang: Lang = "id"
    # Kata tulisan kana dan artinya dalam bahasa Inggris dari pelajarannya, supaya あめ (hujan) tidak menjadi permen
    hints: dict[Annotated[str, StringConstraints(max_length=32)], Annotated[str, StringConstraints(max_length=120)]] = Field(default_factory=dict, max_length=svc.BOARD_LIMIT)


class TranslateIn(BaseModel):
    words: list[tuple[Annotated[str, StringConstraints(max_length=64)], Annotated[str, StringConstraints(max_length=128)]]] = Field(min_length=1, max_length=svc.BATCH)
    lang: Lang


@router.get("/dictionary", response_model=WordList)
def search(user: CurrentUser, db: DbSession, q: str = Query(min_length=1, max_length=64), lang: Lang = "id"):
    """Cari kata dengan tulisan Jepang, romaji, bahasa Inggris, atau bahasa siswa."""
    return {"items": svc.search(db, q, lang)}


@router.post("/dictionary/board", response_model=WordList)
def on_board(body: BoardIn, user: CurrentUser, db: DbSession):
    """Kata yang tertulis di papan. Tanpa AI."""
    return {"items": svc.on_board(db, body.text, body.lang, body.hints)}


@router.post("/dictionary/translate", response_model=WordList)
@limiter.limit("30/minute")
def translate(request: Request, body: TranslateIn, user: CurrentUser, db: DbSession):
    """Terjemahkan arti yang belum ada di bahasa ini (AI, disimpan untuk semua siswa)."""
    out = svc.translate(db, user, body.words, body.lang)
    db.commit()
    return {"items": out}


class MeaningsIn(BaseModel):
    lang: Lang
    kanji: list[Annotated[str, StringConstraints(min_length=1, max_length=1)]] = Field(default_factory=list, max_length=MEANINGS_BATCH)
    words: list[tuple[Annotated[str, StringConstraints(min_length=1, max_length=64)], Annotated[str, StringConstraints(min_length=1, max_length=128)]]] = Field(
        default_factory=list, max_length=MEANINGS_BATCH)
    sentences: list[Annotated[str, StringConstraints(min_length=1, max_length=500)]] = Field(default_factory=list, max_length=MEANINGS_BATCH)


class Meaning(BaseModel):
    key: str = Field(description="Kanji, kata|bacaan, atau kalimatnya")
    text: str
    ai: bool


class MeaningsOut(BaseModel):
    kanji: list[Meaning]
    words: list[Meaning]
    sentences: list[Meaning]


@open_router.post("/meanings", response_model=MeaningsOut)
def meanings(body: MeaningsIn, user: Viewer, db: DbSession):
    """Arti yang sudah tersimpan dalam bahasa ini. Tanpa AI, jadi tamu juga boleh."""
    return meaning_svc.read(db, body.kanji, body.words, body.sentences, body.lang)


@router.post("/meanings/make", response_model=MeaningsOut)
@limiter.limit("20/minute")
def make_meanings(request: Request, body: MeaningsIn, user: CurrentUser, db: DbSession):
    """Sama, dan yang belum ada diterjemahkan AI sekali untuk semua siswa."""
    meaning_svc.make(db, user, body.kanji, body.words, body.sentences, body.lang)
    db.commit()
    return meaning_svc.read(db, body.kanji, body.words, body.sentences, body.lang)


Short = Annotated[str, StringConstraints(max_length=300)]
Step = Literal["goal", "form", "scene", "try", "close"]


class Wrong(BaseModel):
    q: Short
    a: Short


class Stroke(BaseModel):
    """Satu goresan coret bebas (docs/155): x, y, x, y, … di kertas selebar 1200 yang panjangnya mengikuti layar (docs/184)."""

    t: Literal["ink", "red", "eraser"]
    p: list[Annotated[int, Field(ge=0, le=6000)]] = Field(min_length=2, max_length=4000)


class NotePage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    meaning: Short = ""
    form: Short = ""
    example: Short = ""
    example_tr: Short = ""
    sentence: Short = ""
    wrong: list[Wrong] = Field(default_factory=list, max_length=20)
    sensei: list[Annotated[str, StringConstraints(max_length=600)]] = Field(default_factory=list, max_length=10)
    free: str = Field(default="", max_length=5000)
    drawing: list[Stroke] = Field(default_factory=list, max_length=1500)
    steps: list[Step] = Field(default_factory=list, max_length=5)

    @field_validator("drawing")
    @classmethod
    def small(cls, v: list[Stroke]) -> list[Stroke]:
        if any(x > 1200 for s in v for x in s.p[::2]):
            raise ValueError("Coretan keluar dari kertas")
        if sum(len(s.p) for s in v) > 30000:
            raise ValueError("Coretan terlalu besar")
        return v


class NoteIn(BaseModel):
    course: str = Field(min_length=1, max_length=40)
    lesson_key: str = Field(min_length=1, max_length=200)
    title: str = Field(min_length=1, max_length=200)
    href: str = Field(pattern=r"^/[^/\\]", max_length=500)
    page: NotePage
    finished: bool = False
    save: bool = Field(default=False, description="Siswa menekan Simpan: isi ini masuk ke Buku catatan di My Learning. Tanpa ini hanya draf")


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    course: str
    lesson_key: str
    title: str
    href: str
    page: NotePage
    finished_at: datetime | None
    updated_at: datetime
    saved_at: datetime | None
    changed: bool


class NotebookRow(BaseModel):
    """Satu halaman Buku catatan di My Learning (docs/184)."""

    course: str
    lesson_key: str
    title: str
    href: str
    page: NotePage
    saved_at: datetime


@router.get("/notes", response_model=list[NoteOut])
def notes(user: CurrentUser, db: DbSession, course: str = Query(max_length=40), limit: int = Query(default=20, ge=1, le=500)):
    """Catatan satu kelas, yang terbaru dulu. Aplikasi Android mengambil semuanya untuk tanda selesai di jalurnya."""
    return list(db.scalars(select(ClassNote).where(ClassNote.user_id == user.id, ClassNote.course == course)
                           .order_by(ClassNote.updated_at.desc()).limit(limit)))


@router.get("/notes/one", response_model=NoteOut, responses={204: {"description": "Belum ada catatan"}})
def note(user: CurrentUser, db: DbSession, key: str = Query(max_length=200)):
    row = db.scalar(select(ClassNote).where(ClassNote.user_id == user.id, ClassNote.lesson_key == key))
    return row or Response(status_code=status.HTTP_204_NO_CONTENT)


def _notebook(user: CurrentUser, page):
    return select(ClassNote.course, ClassNote.lesson_key, ClassNote.title, ClassNote.href, page.label("page"), ClassNote.saved_at).where(
        ClassNote.user_id == user.id, ClassNote.saved_at.is_not(None))


@router.get("/notebook", response_model=list[NotebookRow])
def notebook(user: CurrentUser, db: DbSession):
    """Semua catatan yang disimpan siswa, yang terbaru dulu. Coretannya tidak ikut karena besar, dibaca saat halamannya dibuka."""
    return db.execute(_notebook(user, ClassNote.saved.op("-")("drawing")).order_by(ClassNote.saved_at.desc())).mappings().all()


@router.get("/notebook/one", response_model=NotebookRow, responses={204: {"description": "Belum disimpan"}})
def notebook_page(user: CurrentUser, db: DbSession, key: str = Query(max_length=200)):
    row = db.execute(_notebook(user, ClassNote.saved).where(ClassNote.lesson_key == key)).mappings().first()
    return row or Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/notes", response_model=NoteOut)
def save_note(body: NoteIn, user: CurrentUser, db: DbSession):
    find = select(ClassNote).where(ClassNote.user_id == user.id, ClassNote.lesson_key == body.lesson_key)
    row = db.scalar(find)
    if row is None:
        row = ClassNote(user_id=user.id, lesson_key=body.lesson_key, course=body.course, title=body.title, href=body.href)
        try:
            with db.begin_nested():
                db.add(row)
        except IntegrityError:  # dua penyimpanan pertama tiba bersamaan
            row = db.scalar(find)
    page = body.page.model_dump()
    if "drawing" not in body.page.model_fields_set:  # tab atau aplikasi lama belum mengenal coretan, jadi jangan menghapusnya
        page["drawing"] = (row.page or {}).get("drawing", [])
    row.course, row.title, row.href, row.page = body.course, body.title, body.href, page
    row.updated_at = datetime.now(UTC)
    if body.finished and row.finished_at is None:
        row.finished_at = datetime.now(UTC)
    if body.save or body.finished:
        row.saved, row.saved_at = page, datetime.now(UTC)
    db.commit()
    db.refresh(row)
    return row
