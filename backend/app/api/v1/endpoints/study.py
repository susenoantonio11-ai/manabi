"""Alat baca kelas (tab Slide di semua halaman kelas): furigana, terjemahan per kalimat, Comprehensive Explanation."""
import uuid
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.ai.study_reader import ComprehensiveExplanation
from app.api.deps import CurrentUser, DbSession
from app.services import study_reader as svc

router = APIRouter(prefix="/study", tags=["study"])
Lang = Literal["id", "en", "ja", "zh", "ko", "vi", "th", "tl", "my", "ne", "es"]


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


@router.post("/reader", response_model=ReaderOut)
def reader(body: ReaderIn, user: CurrentUser, db: DbSession):
    """Kalimat + furigana (tanpa AI). translate=true menambah terjemahan per kalimat (AI, di-cache)."""
    out = svc.reader(db, user, text=body.text, translate=body.translate, lang=body.lang)
    db.commit()
    return out


@router.post("/explain", response_model=ComprehensiveExplanation)
def explain(body: ExplainIn, user: CurrentUser, db: DbSession):
    out = svc.explain(db, user, text=body.text, question_id=body.question_id, lang=body.lang)
    db.commit()
    return out
