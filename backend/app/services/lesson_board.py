"""Papan pelajaran yang disusun akun official langsung di Smart Classroom (docs/149).

Untuk pelajaran tanpa video Sensei. Papan video disimpan di videonya sendiri (explainer_video.py)."""
import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import LessonBoard
from app.schemas.lesson_board import BoardIn, BoardOut
from app.services.explainer_video import tidy


def _out(x: LessonBoard) -> BoardOut:
    return BoardOut(key=x.target_key, captions=x.captions)


def boards(db: Session, keys: list[str]) -> list[BoardOut]:
    return [_out(x) for x in db.scalars(select(LessonBoard).where(LessonBoard.target_key.in_(keys)))]


def save(db: Session, user_id: uuid.UUID, body: BoardIn) -> BoardOut:
    captions = tidy([c.model_dump(exclude_none=True) for c in body.captions if c.role], [])
    if not any(c["text"] for c in captions):
        raise HTTPException(422, detail={"code": "board_empty", "message": "Papannya masih kosong. Tulis sesuatu dulu, atau kembalikan ke papan awal."})
    x = db.get(LessonBoard, body.key) or LessonBoard(target_key=body.key)
    x.captions, x.updated_by = captions, user_id
    db.add(x)
    db.flush()
    return _out(x)


def reset(db: Session, key: str) -> None:
    if x := db.get(LessonBoard, key):
        db.delete(x)
