"""Vocabulary Library: database kosakata JLPT N5-N1 (set 100 kata) + koleksi pribadi + belajar (flashcard SM-2)."""
import uuid
from typing import Literal

from fastapi import APIRouter, File, Query, Response, UploadFile, status

from app.api.deps import CurrentUser, DbSession, Viewer
from app.models.enums import CollectionStatus, VocabSource
from app.schemas.vocab import (
    FlashPack, FlashWord, GradeIn, GradeOut, ImportOut, MyWordIn, MyWordPatch, Overview, ProgressOut, SetCreateIn, SetList, SetOut, StateIn,
    StudySession, TranslateOut, VocabPack, WordDetail, WordList,
)
from app.services import free_lessons
from app.services import vocab_service as svc

router = APIRouter(prefix="/vocab", tags=["vocabulary"])
# Tanpa gerbang siswa: tamu membaca daftar kata dan isi materi contoh saja (docs/166)
open_router = APIRouter(prefix="/vocab", tags=["vocabulary"])
Level = Query(ge=1, le=5)
MAX_CSV = 2 * 1024 * 1024


@open_router.get("/overview", response_model=Overview)
def overview(user: Viewer, db: DbSession):
    return svc.overview(db, user)


@router.get("/progress", response_model=ProgressOut)
def progress(user: CurrentUser, db: DbSession):
    return svc.progress(db, user)


@open_router.get("/sets", response_model=SetList)
def sets(user: Viewer, db: DbSession, level: int = Level, personal: bool = False):
    return svc.list_sets(db, user, level, personal)


@router.post("/sets", response_model=SetOut, status_code=status.HTTP_201_CREATED)
def create_set(body: SetCreateIn, user: CurrentUser, db: DbSession):
    out = svc.create_set(db, user, body.level, body.title)
    db.commit()
    return out


@router.get("/sets/{set_id}", response_model=SetOut)
def get_set(set_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return svc.get_set(db, user, set_id)


@open_router.get("/sets/{set_id}/words", response_model=WordList)
def set_words(set_id: uuid.UUID, user: Viewer, db: DbSession, q: str | None = Query(default=None, max_length=64),
              status: Literal["new", "learning", "familiar", "mastered", "uncollected"] | None = None,
              category: str | None = Query(default=None, max_length=20), bookmarked: bool | None = None):
    out = svc.set_words(db, user, set_id, q, status, category, bookmarked)
    if free_lessons.is_guest(user):
        free = free_lessons.keys(db)
        for w in out.items:
            if f"vocab:{w.vocabulary_id}" not in free:
                w.example = None
    return out


@router.post("/sets/{set_id}/translate", response_model=TranslateOut)
def translate_set(set_id: uuid.UUID, user: CurrentUser, db: DbSession):
    """Lengkapi arti Indonesia dan terjemahan contoh dengan AI (maksimal 25 kata per panggilan). Memakai kuota AI."""
    out = svc.translate_set(db, user, set_id)
    db.commit()
    return out


@router.get("/words", response_model=WordList)
def search(user: CurrentUser, db: DbSession, q: str | None = Query(default=None, max_length=64),
           level: int | None = Query(default=None, ge=1, le=5), category: str | None = Query(default=None, max_length=20),
           limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0)):
    return svc.search_database(db, user, q, level, category, limit, offset)


@open_router.get("/words/{vocabulary_id}", response_model=WordDetail)
def word(vocabulary_id: uuid.UUID, user: Viewer, db: DbSession):
    free_lessons.readable(db, user, [f"vocab:{vocabulary_id}"])
    out = svc.word_detail(db, user, vocabulary_id)
    return out.model_copy(update={"questions": []}) if free_lessons.is_guest(user) else out


@router.post("/words/{vocabulary_id}/collect", response_model=WordDetail)
def collect(vocabulary_id: uuid.UUID, user: CurrentUser, db: DbSession, response: Response):
    _, created = svc.collect(db, user, vocabulary_id)
    db.commit()
    response.status_code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return svc.word_detail(db, user, vocabulary_id)


@router.put("/words/{vocabulary_id}/state", response_model=WordDetail)
def word_state(vocabulary_id: uuid.UUID, body: StateIn, user: CurrentUser, db: DbSession):
    out = svc.set_state(db, user, vocabulary_id, body)
    db.commit()
    return out


@router.get("/my", response_model=WordList)
def my_words(user: CurrentUser, db: DbSession, q: str | None = Query(default=None, max_length=64),
             level: int | None = Query(default=None, ge=0, le=5, description="0 = tanpa level"),
             set_id: uuid.UUID | None = None, source: VocabSource | None = None, status: CollectionStatus | None = None,
             category: str | None = Query(default=None, max_length=20), bookmarked: bool | None = None,
             sort: Literal["recent", "term", "level"] = "recent",
             limit: int = Query(default=50, ge=1, le=200), offset: int = Query(default=0, ge=0),
             pack_id: uuid.UUID | None = Query(default=None, description="Hanya kata di Paket Materi ini")):
    return svc.my_words(db, user, q, level, set_id, source.value if source else None, status.value if status else None,
                        category, bookmarked, sort, limit, offset, pack_id)


@router.get("/packs", response_model=list[VocabPack])
def packs(user: CurrentUser, db: DbSession):
    """Paket Materi: kata yang disimpan dari materi atau ditandai favorit, 50 kata per paket."""
    return svc.packs(db, user)


@router.get("/flashcard/packs", response_model=list[FlashPack])
def flash_packs(user: CurrentUser, db: DbSession, level: int = Query(ge=0, le=5, description="0 = di luar daftar level"), material: bool = False):
    """Paket Vocabulary Flashcard: 50 kata per paket, beserta mana yang sudah pernah diingat siswa ini. material = hanya Paket Materi."""
    return svc.flash_packs(db, user, level, material)


@router.get("/flashcard/study", response_model=list[FlashWord])
def flash_study(user: CurrentUser, db: DbSession, level: int = Query(ge=0, le=5),
                source: Literal["due", "new", "bookmark", "all"] = "all", limit: int = Query(default=20, ge=1, le=50),
                exclude: str = Query(default="", max_length=6000, description="Awalan key (8 huruf) yang tidak perlu dikirim lagi, dipisah koma"),
                shuffle: bool = False, pack: str | None = Query(default=None, max_length=32, description="Nama paket, mis. KT-N5-01")):
    return svc.flash_study(db, user, level, source, limit, exclude, shuffle, pack)


@router.get("/forgotten", response_model=list[FlashWord])
def forgotten(user: CurrentUser, db: DbSession, limit: int = Query(default=4, ge=1, le=20)):
    return svc.forgotten(db, user, limit)


@router.post("/my", response_model=WordDetail, status_code=status.HTTP_201_CREATED)
def create_word(body: MyWordIn, user: CurrentUser, db: DbSession):
    out = svc.create_word(db, user, body)
    db.commit()
    return out


@router.get("/my/export.csv")
def export_csv(user: CurrentUser, db: DbSession):
    return Response(svc.export_csv(db, user), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": 'attachment; filename="kosakata-saya.csv"'})


@router.post("/my/import", response_model=ImportOut)
async def import_csv(user: CurrentUser, db: DbSession, file: UploadFile = File(...)):
    raw = await file.read(MAX_CSV + 1)
    if len(raw) > MAX_CSV:
        raise svc._err(413, "file_too_large", "File CSV maksimal 2 MB.")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        raise svc._err(422, "bad_encoding", "Simpan file CSV dengan encoding UTF-8.") from None
    out = svc.import_csv(db, user, text)
    db.commit()
    return out


@router.get("/my/{card_id}", response_model=WordDetail)
def my_word(card_id: uuid.UUID, user: CurrentUser, db: DbSession):
    return svc.card_detail(db, user, card_id)


@router.patch("/my/{card_id}", response_model=WordDetail)
def update_word(card_id: uuid.UUID, body: MyWordPatch, user: CurrentUser, db: DbSession):
    out = svc.update_word(db, user, card_id, body)
    db.commit()
    return out


@router.delete("/my/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_word(card_id: uuid.UUID, user: CurrentUser, db: DbSession):
    svc.delete_word(db, user, card_id)
    db.commit()


@router.get("/study", response_model=StudySession)
def study(user: CurrentUser, db: DbSession, mode: Literal["set", "random", "daily", "incorrect", "due"] = "daily",
          set_id: uuid.UUID | None = None, level: int | None = Query(default=None, ge=1, le=5),
          limit: int = Query(default=20, ge=1, le=100)):
    return StudySession(mode=mode, items=svc.study_session(db, user, mode, set_id, level, limit))


@router.post("/study/grade", response_model=GradeOut)
def grade(body: GradeIn, user: CurrentUser, db: DbSession):
    out = svc.grade(db, user, body.vocabulary_id, body.card_id, body.grade)
    db.commit()
    return out
