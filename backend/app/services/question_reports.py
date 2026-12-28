"""Laporan soal: dikirim siswa dari ruang simulasi, dibaca dan ditutup admin di Tambah Materi > Semua materi (docs/76, docs/178)."""
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import ExamSession, ExamSessionQuestion, Question, QuestionReport, User
from app.schemas.practice import QuestionReportIn, QuestionReportOut
from app.services.practice_service import _err


def report(db: Session, user: User, s: ExamSession, data: QuestionReportIn) -> None:
    in_session = db.scalar(select(ExamSessionQuestion.id).where(ExamSessionQuestion.session_id == s.id,
                                                                ExamSessionQuestion.question_id == data.question_id))
    if in_session is None:
        raise _err(404, "not_in_session", "Soal tidak ada di sesi ini")
    values = {"reason": data.reason, "note": (data.note or "").strip() or None, "created_at": datetime.now(UTC),
              "resolved_at": None}
    db.execute(insert(QuestionReport).values(id=uuid.uuid4(), question_id=data.question_id, user_id=user.id, **values)
               .on_conflict_do_update(constraint="uq_question_reports_question_user", set_=values))


def list_open(db: Session) -> list[QuestionReportOut]:
    rows = db.execute(select(QuestionReport, Question.code, Question.stem_ja)
                      .join(Question, Question.id == QuestionReport.question_id)
                      .where(QuestionReport.resolved_at.is_(None)).order_by(QuestionReport.created_at.desc()).limit(100))
    return [QuestionReportOut(id=r.id, question_id=r.question_id, code=code, stem_ja=stem or "", reason=r.reason,
                              note=r.note, created_at=r.created_at) for r, code, stem in rows]


def resolve(db: Session, report_id: uuid.UUID) -> None:
    r = db.get(QuestionReport, report_id)
    if r is None:
        raise _err(404, "not_found", "Laporan tidak ditemukan")
    r.resolved_at = r.resolved_at or datetime.now(UTC)
