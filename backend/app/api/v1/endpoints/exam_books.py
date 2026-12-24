"""Buku soal simulasi untuk admin (docs/104): unggah, baca bagian demi bagian, audio, dan penayangan."""
import uuid

from fastapi import APIRouter, BackgroundTasks, File, Query, UploadFile, status

from app.api.deps import AdminUser, DbSession
from app.schemas.exam_books import (
    AudioIn, BookAudio, BookCreate, BookOut, BookQuestionsOut, BooksOut, ChunkOut, PublishIn, ReadIn,
)
from app.services import exam_books as svc

router = APIRouter(prefix="/exam-books", tags=["exam-books"])


@router.get("", response_model=BooksOut)
def listing(user: AdminUser, db: DbSession):
    return svc.listing(db, user)


@router.post("/chunk", response_model=ChunkOut, status_code=status.HTTP_201_CREATED)
def chunk(user: AdminUser, file: UploadFile = File(...)):
    return ChunkOut(key=svc.save_chunk(user, file.file.read(svc.CHUNK_MB * 1024 * 1024 + 1)))


@router.post("", response_model=BookOut, status_code=status.HTTP_201_CREATED)
def create(body: BookCreate, background: BackgroundTasks, user: AdminUser, db: DbSession):
    b = svc.create(db, user, body)
    db.commit()
    background.add_task(svc.prepare, b.id)
    return svc.out(db, b)


@router.post("/{book_id}/read", response_model=BookOut)
def read(book_id: uuid.UUID, body: ReadIn, user: AdminUser, db: DbSession):
    """Mulai atau hentikan pembacaan. Bagian yang sedang dibaca selalu diselesaikan dulu."""
    return svc.out(db, svc.read(db, user, book_id, body))


@router.post("/{book_id}/audio", response_model=BookAudio, status_code=status.HTTP_201_CREATED)
def add_audio(book_id: uuid.UUID, body: AudioIn, user: AdminUser, db: DbSession):
    a = svc.add_audio(db, user, book_id, body)
    db.commit()
    return BookAudio(id=a.id, title=a.title, duration_seconds=a.duration_seconds)


@router.post("/{book_id}/publish", response_model=BookOut)
def publish(book_id: uuid.UUID, body: PublishIn, user: AdminUser, db: DbSession):
    b = svc.publish(db, user, book_id, body.published)
    db.commit()
    return svc.out(db, b)


@router.get("/{book_id}/questions", response_model=BookQuestionsOut)
def questions(book_id: uuid.UUID, user: AdminUser, db: DbSession, offset: int = Query(0, ge=0), limit: int = Query(20, ge=1, le=100)):
    return svc.questions(db, user, book_id, offset, limit)


@router.delete("/{book_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete(book_id: uuid.UUID, user: AdminUser, db: DbSession):
    svc.delete(db, user, book_id)
    db.commit()
