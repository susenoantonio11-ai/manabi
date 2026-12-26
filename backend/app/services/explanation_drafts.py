"""Penjelasan jawaban yang belum ada (docs/134): dihitung, ditulis AI sebagai draf, lalu disetujui admin.

Aturan yang dijaga di sini, bukan di halaman:
- Draf disimpan di tabel sendiri, jadi siswa tidak mungkin melihatnya sebelum disetujui.
- AI mengerjakan soalnya dulu tanpa melihat kunci. Yang hasilnya berbeda ditandai, kuncinya tidak pernah diubah.
- Soal mendengar tanpa naskah dan bacaan tanpa teks tidak dikirim ke AI, karena alasannya hanya akan dikarang.
- Soal atau kunci yang berubah setelah draf ditulis membuat draf itu tidak bisa disetujui.
- Penjelasan dari sumber atau guru yang sudah ada tidak pernah ditimpa.
"""
import hashlib
import json
import logging
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import and_, delete, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from app.ai.answer_why import WHY_SYSTEM, WHY_VERSION, AnswerWhyBatch, why_prompt
from app.core.config import get_settings
from app.models import ExplanationDraft, MediaAsset, Question, QuestionExplanation, ReadingPassage, User, UserAnswer
from app.models.enums import Category, ContentOrigin, ExplanationKind, VerificationStatus
from app.schemas.explanations import ApproveOut, DraftIn, DraftOut, DraftPage, Skipped, WhyCell, WhyOverview, WriteIn
from app.schemas.quiz import KeyCheck
from app.services import audit, exam_program
from app.services.practice_service import question_level
from app.services.quiz_service import _err, _message, check_keys, student_ready

log = logging.getLogger("app.explanations")
BATCH = 4
STALE = timedelta(minutes=12)       # lebih lama dari dua panggilan AI terpanjang
D = ExplanationDraft
BUSY = ("queued", "writing")
STOPPED = "Penulisan terhenti di tengah jalan. Tekan tulis lagi untuk melanjutkan."
_TEXTS = ("explanation_id", "translation_id", "key_point")


# ------------------------------------------------------------------ syarat SQL

def _filled(col):
    return func.length(func.trim(func.coalesce(col, ""))) > 0


def _has_text(kind: ExplanationKind):
    """Teks berbahasa Indonesia yang berlaku. Penjelasan AI untuk isi soal lama (stale) tidak dihitung."""
    e = QuestionExplanation
    return select(e.id).where(e.question_id == Question.id, e.kind == kind, e.language == "id", _filled(e.content["text"].astext),
                              func.coalesce(e.content["stale"].astext, "false") != "true").correlate(Question).exists()


def missing():
    return ~_has_text(ExplanationKind.CORRECT_ANSWER)


def _shared_text():
    return select(ReadingPassage.id).where(ReadingPassage.id == Question.passage_id, ReadingPassage.deleted_at.is_(None),
                                           _filled(ReadingPassage.passage_text)).correlate(Question).exists()


def _no_script():
    heard = select(MediaAsset.id).where(MediaAsset.id == Question.audio_asset_id, _filled(MediaAsset.transcript_ja)).correlate(Question).exists()
    return and_(Question.category == Category.LISTENING, ~_filled(Question.passage_ja), ~_shared_text(),
                or_(Question.audio_start_ms.is_not(None), ~heard))


def _no_passage():
    return and_(Question.category == Category.READING, ~_filled(Question.passage_ja), ~_shared_text(), Question.image_asset_id.is_(None))


def _drafted(*status: str):
    return select(D.question_id).where(D.question_id == Question.id, D.status.in_(status)).correlate(Question).exists()


def _wrong():
    return select(func.count()).select_from(UserAnswer).where(UserAnswer.question_id == Question.id, UserAnswer.is_correct.is_(False)
                                                              ).correlate(Question).scalar_subquery()


# ------------------------------------------------------------------ hitungan

def _release(db: Session) -> None:
    """Backend dimulai ulang saat AI menulis: jangan biarkan antreannya menggantung."""
    last = db.scalar(select(func.max(D.updated_at)).where(D.status.in_(BUSY)))
    if last and last < datetime.now(UTC) - STALE:
        db.execute(update(D).where(D.status.in_(BUSY)).values(status="failed", error=STOPPED, updated_at=datetime.now(UTC)))


def overview(db: Session) -> WhyOverview:
    _release(db)
    rows = select(exam_program.is_jft(db).label("jft"), question_level().label("level"), Question.category.label("category"),
                  missing().label("missing"), _drafted(*BUSY, "ready").label("drafted"), _no_script().label("no_script"),
                  _no_passage().label("no_passage")).where(student_ready()).subquery()
    r = rows.c

    def n(*where):
        return func.count().filter(r.missing, *where)

    cells = [WhyCell(exam="jft" if jft else "jlpt", level=level, category=cat, total=total, missing=gone, todo=todo, open=left, no_script=ns, no_passage=np)
             for jft, level, cat, total, gone, todo, left, ns, np in db.execute(select(
                 r.jft, r.level, r.category, func.count(), n(), n(~r.drafted, ~r.no_script, ~r.no_passage), n(~r.drafted), n(r.no_script), n(r.no_passage)
             ).group_by(r.jft, r.level, r.category))]
    counts = dict(db.execute(select(D.status, func.count()).join(Question, Question.id == D.question_id).where(
        Question.deleted_at.is_(None), or_(D.status.in_(BUSY), missing())).group_by(D.status)).all())
    error = db.scalar(select(D.error).where(D.status == "failed").order_by(D.updated_at.desc()).limit(1)) if counts.get("failed") else None
    return WhyOverview(ai=get_settings().resolved_ai_provider != "none", cells=cells, working=sum(counts.get(s, 0) for s in BUSY),
                       ready=counts.get("ready", 0), failed=counts.get("failed", 0), error=error)


# ------------------------------------------------------------------ isi soal

def _load(db: Session, ids: list[uuid.UUID]) -> dict[uuid.UUID, Question]:
    return {q.id: q for q in db.scalars(select(Question).where(Question.id.in_(ids), Question.deleted_at.is_(None))
                                        .options(selectinload(Question.options)))}


def _item(db: Session, q: Question) -> dict:
    """Bentuk soal yang sama dengan butir kuis, supaya pemeriksaan kuncinya sama."""
    opts = sorted(q.options, key=lambda o: o.position)
    passage = q.effective_passage_ja or ""
    if not passage.strip() and q.category == Category.LISTENING and q.audio_asset_id and q.audio_start_ms is None:
        passage = db.scalar(select(MediaAsset.transcript_ja).where(MediaAsset.id == q.audio_asset_id)) or ""
    return {"prompt_ja": q.prompt_ja or "", "passage_ja": passage, "stem_ja": q.stem_ja, "target_text": q.target_text or "",
            "options": [o.text_ja for o in opts], "answer": next((i for i, o in enumerate(opts, 1) if o.is_correct), 0),
            "key_check": KeyCheck().model_dump()}


def _print(q: Question, x: dict) -> str:
    kept = [x[k] for k in ("prompt_ja", "passage_ja", "stem_ja", "target_text", "options", "answer")] + [str(q.image_asset_id)]
    return hashlib.sha256(json.dumps(kept, ensure_ascii=False).encode()).hexdigest()


def _has(db: Session, qid: uuid.UUID, kind: ExplanationKind) -> bool:
    return bool(db.scalar(select(_has_text(kind)).select_from(Question).where(Question.id == qid)))


# ------------------------------------------------------------------ menulis dengan AI

def start(db: Session, admin: User, body: WriteIn) -> None:
    from app.services.ai_service import ensure_ai
    if body.ai:
        ensure_ai(db, admin)
    _release(db)
    if db.scalar(select(func.count()).select_from(D).where(D.status.in_(BUSY))):
        raise _err(409, "writing", "AI masih menulis. Tunggu sampai selesai atau hentikan dulu.")
    where = [student_ready(), missing(), ~_drafted(*BUSY, "ready")]
    if body.ai:
        where += [~_no_script(), ~_no_passage()]
    if body.exam:
        jft = exam_program.is_jft(db)
        where.append(jft if body.exam == "jft" else ~jft)
    if body.level:
        where.append(question_level() == body.level)
    if body.category:
        where.append(Question.category == body.category)
    # Yang paling sering salah didahulukan, yang tadi gagal belakangan supaya tidak menghalangi yang lain
    ids = list(db.scalars(select(Question.id).where(*where).order_by(_drafted("failed"), _wrong().desc(), Question.code).limit(body.count)))
    if not ids:
        raise _err(409, "nothing_to_write", "Tidak ada soal yang perlu ditulis di pilihan ini.")
    now, qs = datetime.now(UTC), {} if body.ai else _load(db, ids)
    values = []
    for i, qid in enumerate(ids):
        x = None if body.ai else _item(db, qs[qid])
        values.append({"question_id": qid, "created_by": admin.id, "status": "queued" if body.ai else "ready", "by_ai": body.ai, "edited": False,
                       "fingerprint": _print(qs[qid], x) if x else "", "content": _blank(len(x["options"])) if x else {}, "key_check": KeyCheck().model_dump(),
                       "error": None, "model": None, "created_at": now + timedelta(microseconds=i), "updated_at": now})
    stmt = insert(D).values(values)
    db.execute(stmt.on_conflict_do_update(index_elements=[D.question_id], set_={k: stmt.excluded[k] for k in values[0] if k != "question_id"},
                                          where=D.status == "failed"))
    audit.record(db, "explanations.write", admin.id, "explanation_draft", None, meta={"count": len(ids), "ai": body.ai})


def _blank(options: int) -> dict:
    return {"explanation_id": "", "translation_id": "", "key_point": "", "option_notes": [""] * options}


def stop(db: Session) -> None:
    """Yang belum mulai dibatalkan. Yang sedang ditulis diselesaikan dulu."""
    db.execute(delete(D).where(D.status == "queued"))


def _write(db: Session, user: User, qs: list[Question], note: str = "") -> tuple[list[dict | None], str]:
    """[{content, key_check, fingerprint}] seurut qs. None = AI tidak memberi penjelasan yang bisa dipakai."""
    from app.services.ai_service import _call, _image_attachment
    items, files = [_item(db, q) for q in qs], None
    if qs[0].image_asset_id:
        image = _image_attachment(db, qs[0])
        if image is None:
            raise _err(422, "image_missing", "Gambar soalnya tidak bisa dibaca, jadi penjelasannya belum bisa ditulis AI.")
        files = [image]
    if any(not x["answer"] for x in items):
        raise _err(409, "no_key", "Kunci jawabannya sudah dihapus dari soal ini.")
    check_keys(db, user, items, files)
    res, usage = _call(db, user, system=WHY_SYSTEM, content=why_prompt(items, note), schema=AnswerWhyBatch, prompt_version=WHY_VERSION,
                       purpose="answer_why", attachments=files)
    found, out = {a.n: a for a in res.answers}, []
    for n, (q, x) in enumerate(zip(qs, items, strict=True), 1):
        a = found.get(n)
        if a is None or not a.explanation_id.strip():
            out.append(None)
            continue
        size = len(x["options"])
        notes = [t.strip()[:500] for t in a.option_notes]
        out.append({"key_check": x["key_check"], "fingerprint": _print(q, x), "content": {
            "explanation_id": a.explanation_id.strip()[:4000], "key_point": a.key_point.strip()[:600],
            # Jumlah catatan yang tidak sama dengan jumlah pilihan bisa menempel di pilihan yang salah, jadi tidak dipakai
            "option_notes": notes if len(notes) == size else [""] * size,
            "translation_id": "" if _has(db, q.id, ExplanationKind.TRANSLATION_ID) else a.translation_id.strip()[:4000]}})
    return out, usage.model


NO_WHY = "AI tidak menemukan alasan yang cocok dengan kuncinya. Periksa kunci soal ini, atau tulis sendiri."


def _claim(db: Session) -> list[uuid.UUID]:
    """Kelompok berikutnya. Soal bergambar dikerjakan sendiri supaya gambarnya tidak tertukar."""
    rows = db.execute(select(D, Question.image_asset_id).join(Question, Question.id == D.question_id).where(D.status == "queued")
                      .order_by(D.created_at).limit(BATCH).with_for_update(of=D, skip_locked=True)).all()
    if not rows:
        return []
    group = [rows[0]] if rows[0][1] else [r for r in rows if not r[1]]
    now = datetime.now(UTC)
    for d, _ in group:
        d.status = "writing"
    ids = [d.question_id for d, _ in group]
    db.flush()
    db.execute(update(D).where(D.status.in_(BUSY)).values(updated_at=now))    # tanda penulisnya masih jalan
    return ids


def run(user_id: uuid.UUID) -> None:
    """Latar belakang dengan sesi sendiri. Setiap kelompok langsung disimpan, jadi halaman melihat kemajuan yang nyata."""
    from app.db.session import SessionLocal
    failed = 0
    while True:
        with SessionLocal() as db:
            ids, user = _claim(db), db.get(User, user_id)
            db.commit()
            if not ids or user is None:
                return
            made, model, error, own = {}, None, None, False
            try:
                qs = _load(db, ids)
                if qs:
                    todo = [qs[i] for i in ids if i in qs]
                    done, model = _write(db, user, todo)
                    made = {q.id: m for q, m in zip(todo, done, strict=True)}
            except HTTPException as e:
                error, own = _message(e), e.status_code in (409, 422)    # salahnya di soal itu sendiri, bukan di AI
            except Exception as e:  # noqa: BLE001 - status harus selalu selesai
                log.exception("penjelasan soal gagal ditulis")
                db.rollback()
                error = f"Penjelasan gagal ditulis ({type(e).__name__})"
            failed = failed + 1 if error and not own else 0
            db.commit()     # catatan pemakaian AI
            for d in db.scalars(select(D).where(D.question_id.in_(ids), D.status == "writing").with_for_update().execution_options(populate_existing=True)):
                _put(d, made.get(d.question_id), model, error or NO_WHY)
            if failed >= 2:     # AI sedang bermasalah: sisanya dikembalikan, bukan ditandai gagal satu per satu
                stop(db)
            db.commit()


def _put(d: ExplanationDraft, m: dict | None, model: str | None, error: str) -> None:
    d.updated_at = datetime.now(UTC)
    if m is None:
        d.status, d.error = "failed", error
    else:
        d.status, d.error, d.model, d.by_ai, d.edited = "ready", None, model, True, False
        d.content, d.key_check, d.fingerprint = m["content"], m["key_check"], m["fingerprint"]


# ------------------------------------------------------------------ meninjau

def _draft(db: Session, qid: uuid.UUID) -> ExplanationDraft:
    d = db.scalar(select(D).where(D.question_id == qid, D.status == "ready").with_for_update().execution_options(populate_existing=True))
    if d is None:
        raise _err(404, "not_found", "Draf penjelasan ini sudah tidak ada.")
    return d


def _outs(db: Session, stmt) -> list[DraftOut]:
    out = []
    rows = db.execute(stmt.add_columns(exam_program.is_jft(db), question_level(), _has_text(ExplanationKind.TRANSLATION_ID), _wrong())).all()
    qs = _load(db, [r[0].question_id for r in rows])
    for d, jft, level, translated, wrong in rows:
        q = qs[d.question_id]
        x = _item(db, q)
        out.append(DraftOut(
            question_id=q.id, code=q.code, exam="jft" if jft else "jlpt", level=level, category=q.category, question_type=q.question_type,
            **{k: x[k] for k in ("prompt_ja", "passage_ja", "stem_ja", "target_text", "options", "answer")}, image_asset_id=q.image_asset_id,
            audio_asset_id=q.audio_asset_id, audio_start_ms=q.audio_start_ms, audio_end_ms=q.audio_end_ms,
            **{**_blank(len(x["options"])), **d.content}, has_translation=translated, by_ai=d.by_ai, edited=d.edited,
            changed=d.fingerprint != _print(q, x), wrong=wrong, key_check=KeyCheck(**d.key_check), updated_at=d.updated_at))
    return out


def _ready():
    return select(D).join(Question, Question.id == D.question_id).where(D.status == "ready", Question.deleted_at.is_(None), missing())


def page(db: Session, offset: int, limit: int, look: bool) -> DraftPage:
    """look = hanya yang perlu dilihat: kuncinya diragukan atau belum diperiksa."""
    stmt = _ready()
    if look:
        stmt = stmt.where(D.key_check["state"].astext != "match")
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(_ready().where(D.key_check["state"].astext == "match").with_only_columns(D.question_id, D.fingerprint, D.content)).all()
    qs = _load(db, [r[0] for r in rows])
    good = [qid for qid, mark, content in rows if content.get("explanation_id") and mark == _print(qs[qid], _item(db, qs[qid]))]
    return DraftPage(total=total, good=good[:200], items=_outs(db, stmt.order_by(D.created_at, D.question_id).offset(offset).limit(limit)))


def one(db: Session, qid: uuid.UUID) -> DraftOut:
    db.expire_all()
    out = _outs(db, _ready().where(D.question_id == qid))
    if not out:
        raise _err(404, "not_found", "Draf penjelasan ini sudah tidak ada.")
    return out[0]


def edit(db: Session, qid: uuid.UUID, body: DraftIn) -> None:
    d = _draft(db, qid)
    size = len(d.content.get("option_notes") or body.option_notes)
    new = {**{k: getattr(body, k).strip() for k in _TEXTS}, "option_notes": ([n.strip() for n in body.option_notes] + [""] * size)[:size]}
    if new != d.content:
        d.content, d.edited, d.updated_at = new, True, datetime.now(UTC)


def rewrite(db: Session, admin: User, qid: uuid.UUID, note: str) -> None:
    """Tulis lagi satu draf, misalnya setelah soalnya dibetulkan. Draf lama tetap ada sampai penggantinya jadi."""
    from app.services.ai_service import ensure_ai
    ensure_ai(db, admin)
    _draft(db, qid)
    db.commit()     # jangan menahan kunci baris selama AI menulis
    q = _load(db, [qid]).get(qid)
    if q is None:
        raise _err(404, "not_found", "Soalnya sudah dihapus.")
    if db.scalar(select(or_(_no_script(), _no_passage())).select_from(Question).where(Question.id == qid)):
        raise _err(422, "no_source", "Naskah audio atau bacaan soal ini belum ada, jadi AI tidak punya dasar untuk menjelaskannya.")
    (made,), model = _write(db, admin, [q], note)
    db.commit()
    if made is None:
        raise _err(502, "ai_empty", NO_WHY)
    _put(_draft(db, qid), made, model, "")


def discard(db: Session, qid: uuid.UUID) -> None:
    db.delete(_draft(db, qid))


def approve(db: Session, admin: User, ids: list[uuid.UUID]) -> ApproveOut:
    """Satu-satunya jalan draf menjadi penjelasan yang dilihat siswa."""
    from app.services.ai_service import _upsert
    ids = list(dict.fromkeys(ids))
    drafts = {d.question_id: d for d in db.scalars(select(D).where(D.question_id.in_(ids), D.status == "ready").order_by(D.question_id)
                                                   .with_for_update().execution_options(populate_existing=True))}
    qs, skipped, done = _load(db, ids), [], []
    for qid in ids:
        d, q = drafts.get(qid), qs.get(qid)
        if d is None or q is None:
            skipped.append(Skipped(question_id=qid, code="gone"))
            continue
        x, c = _item(db, q), d.content
        if _has(db, qid, ExplanationKind.CORRECT_ANSWER):
            db.delete(d)
            skipped.append(Skipped(question_id=qid, code="has_explanation"))
            continue
        if d.fingerprint != _print(q, x):
            skipped.append(Skipped(question_id=qid, code="changed"))
            continue
        if not c.get("explanation_id"):
            skipped.append(Skipped(question_id=qid, code="empty"))
            continue
        ai = d.by_ai and not d.edited
        kw = {"status": VerificationStatus.VERIFIED, **({"model": d.model, "prompt_version": WHY_VERSION} if ai else {})}
        origin = ContentOrigin.AI_GENERATED if ai else ContentOrigin.USER
        # Nomor pilihan mengikuti posisi di soal, bukan urutannya di daftar
        places = [o.position for o in sorted(q.options, key=lambda o: o.position)]
        key = places[x["answer"] - 1] if x["answer"] else None
        # Baris lama di sini pasti kosong atau untuk isi soal yang sudah berubah, jadi aman diganti
        _upsert(db, admin, q, ExplanationKind.CORRECT_ANSWER, {"text": c["explanation_id"], "answer_position": key, "key_status": "verified"},
                origin, protect_human=False, **kw)
        notes = [{"position": p, "note_id": n} for p, n in zip(places, c.get("option_notes") or [], strict=False) if n]
        if notes:
            _upsert(db, admin, q, ExplanationKind.DISTRACTORS, {"options": notes, "answer_position": key, "key_status": "verified"}, origin, **kw)
        if c.get("key_point"):
            _upsert(db, admin, q, ExplanationKind.EXAM_STRATEGY, {"text": "", "key_points": [c["key_point"]]}, origin, **kw)
        if c.get("translation_id") and not _has(db, qid, ExplanationKind.TRANSLATION_ID):
            _upsert(db, admin, q, ExplanationKind.TRANSLATION_ID, {"text": c["translation_id"]}, origin, **kw)
        db.delete(d)
        done.append(str(qid))
    if done:
        audit.record(db, "explanations.approved", admin.id, "explanation_draft", None, meta={"questions": done})
    db.flush()
    return ApproveOut(approved=len(done), skipped=skipped)
