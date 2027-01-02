"""Soal JLPT dan soal JFT dipisah menurut program yang diambil siswa (user 2026-12-26, docs/128).

Soal JFT = soal dari materi, koleksi, atau folder yang namanya memuat "JFT", aturan yang sama dengan `isJftMaterial` di
frontend. Selain itu soal JLPT. Program siswa dibaca dari enrollment aktif, bukan dari kiriman browser.
"""
import re
import uuid
from collections.abc import Iterable
from typing import Literal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Document, LearningMaterial, MediaAsset, MediaFolder, Question, User
from app.models.enums import EnrollmentStatus, UserRole
from app.models.learning_material import LearningMaterialAsset
from app.models.question_bank import QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion
from app.services import enrollment

Exam = Literal["jlpt", "jft"]
EXAMS: tuple[Exam, ...] = ("jlpt", "jft")
JFT = re.compile(r"(?<![a-z])jft(?![a-z])", re.IGNORECASE)


def exams_of(db: Session, user: User) -> list[Exam]:
    """Ujian yang soalnya boleh tampil. Akun official mendapat keduanya. Menu ujian yang bukan
    programnya tetap terlihat di halaman, isinya hanya keterangan."""
    if user.role == UserRole.ADMIN or user.viewing:
        return list(EXAMS)
    active = {e.program for e in enrollment.list_for_user(db, user.id) if e.status == EnrollmentStatus.ACTIVE}
    return [x for x in EXAMS if x in active]


def _named(rows: Iterable[tuple[uuid.UUID, uuid.UUID | None, str]]) -> set[uuid.UUID]:
    """Folder yang namanya, atau nama salah satu folder di atasnya, memuat JFT."""
    by_id = {fid: (parent, name) for fid, parent, name in rows}
    out = set()
    for fid in by_id:
        cur, seen = fid, set()
        while cur in by_id and cur not in seen:
            seen.add(cur)
            parent, name = by_id[cur]
            if JFT.search(name):
                out.add(fid)
                break
            cur = parent
    return out


def is_jft(db: Session):
    """Syarat SQL: soal ini soal JFT. Selalu benar atau salah, tidak pernah NULL, jadi aman dibalik."""
    folders = _named(db.execute(select(MediaFolder.id, MediaFolder.parent_id, MediaFolder.name)).all())
    shelves = _named(db.execute(select(QuestionBankFolder.id, QuestionBankFolder.parent_id, QuestionBankFolder.name)).all())
    docs = {i for i, name, folder in db.execute(select(Document.id, Document.original_filename, Document.folder_id))
            if folder in folders or JFT.search(name)}
    media = {i for i, name, folder in db.execute(select(MediaAsset.id, MediaAsset.title, MediaAsset.folder_id))
             if folder in folders or JFT.search(name)}
    materials = set()
    for mid, title, doc, asset in db.execute(select(LearningMaterial.id, LearningMaterial.title, LearningMaterial.document_id,
                                                    LearningMaterial.media_asset_id)):
        if doc in docs or asset in media or (title and JFT.search(title)):
            materials.add(mid)
            # None jangan pernah masuk: materi yang hanya punya audio akan cocok dengan semua materi audio lain (docs/251)
            docs |= {doc} - {None}
            media |= {asset} - {None}
    for doc, asset in db.execute(select(LearningMaterialAsset.document_id, LearningMaterialAsset.media_asset_id)
                                 .where(LearningMaterialAsset.material_id.in_(materials))):
        docs |= {doc} - {None}
        media |= {asset} - {None}
    records = {i for i, title, folder, mid in db.execute(select(QuestionBankRecord.id, QuestionBankRecord.title,
                                                                QuestionBankRecord.folder_id, QuestionBankRecord.material_id))
               if folder in shelves or mid in materials or (title and JFT.search(title))}
    return func.coalesce(or_(
        *(func.coalesce(col.in_(ids - {None}), False) for col, ids in (
            (Question.source_document_id, docs), (Question.audio_asset_id, media), (Question.folder_id, folders))),
        select(QuestionBankRecordQuestion.question_id).where(QuestionBankRecordQuestion.question_id == Question.id,
                                                             QuestionBankRecordQuestion.record_id.in_(records)).exists()), False)
