"""Kuis di Tambah Materi: AI menulis, kuncinya diperiksa, guru meninjau, lalu terbit (docs/131).

Aturan yang dijaga di sini, bukan di halaman:
- Soal baru masuk Question Bank setelah guru menandainya "sudah diperiksa" dan tidak ada kesalahan isi.
- Kunci diperiksa dua kali: AI mengerjakan soalnya lagi tanpa melihat kunci. Hasil yang berbeda ditampilkan, tidak diubah diam-diam.
- Soal mendengar tidak bisa terbit tanpa audio.
- Mengubah isi soal membatalkan tanda periksa, hasil pemeriksaan kunci, dan audionya.
"""
import hashlib
import logging
import random
import re
import unicodedata
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.ai.providers.base import Attachment
from app.ai.quiz import (
    CHECK_SYSTEM, KINDS, QUIZ_CHECK_VERSION, QUIZ_VERSION, WRITE_SYSTEM, QuizBatch, QuizCheck, QuizQuestion, check_prompt,
    kinds_for, write_prompt,
)
from app.models import ExtractionJob, GrammarPattern, LearningMaterial, MediaAsset, Question, QuestionOption, QuizDraft, User
from app.models.enums import (
    AnswerOrigin, Category, ContentOrigin, ExplanationKind, MediaKind, SourceType, VerificationStatus,
)
from app.models.question_bank import QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion
from app.schemas.question_bank import QBFolderIn, TransferIn
from app.schemas.questions import QuestionIn
from app.schemas.quiz import (
    MAX_ITEMS, AudioOut, Issue, ItemIn, ItemOut, KeyCheck, QuizIn, QuizOut, QuizPatch, QuizSetup, QuizSummary, ShelfCell,
)
from app.services import audit, furigana, question_bank_service as qb, question_service, tts
from app.services.grammar_norm import normalize

log = logging.getLogger("app.quiz")
BATCH = 4
STALE = timedelta(minutes=12)            # lebih lama dari dua panggilan AI terpanjang
SOURCE_CHARS = 8000
AUDIO_FILE = "manabi-kuis-"              # audio kuis tidak didaftarkan sebagai materi Content Studio
CLASS_JA = {"kanji": "漢字", "vocabulary": "語彙", "grammar": "文法", "reading": "読解", "listening": "聴解"}
# Nama folder memuat kata JFT, yang dipakai exam_program.is_jft untuk memisahkan soalnya
FOLDER = {"jlpt": "Persiapan & Simulasi Ujian JLPT", "jft": "Persiapan & Simulasi Ujian JFT"}
_BLANK = re.compile(r"[（(][\s　]*[)）]")
_SLOT = re.compile(r"＿{2,}|_{2,}|★")
_TEXTS = ("passage_ja", "stem_ja", "target_text", "translation_id", "explanation_id", "key_point")


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def _norm(s: str) -> str:
    return re.sub(r"[\s　]+", "", unicodedata.normalize("NFKC", s or "")).lower()


def _message(e: HTTPException) -> str:
    return str(e.detail.get("message") if isinstance(e.detail, dict) else e.detail)


def get(db: Session, did: uuid.UUID, *, lock: bool = False) -> QuizDraft:
    stmt = select(QuizDraft).where(QuizDraft.id == did)
    d = db.scalar(stmt.with_for_update().execution_options(populate_existing=True) if lock else stmt)
    if d is None:
        raise _err(404, "not_found", "Kuis tidak ditemukan")
    if (d.status == "writing" or d.voicing) and d.updated_at < datetime.now(UTC) - STALE:
        # Backend dimulai ulang saat AI menulis: jangan biarkan statusnya menggantung
        if d.status == "writing":
            d.status, d.error = _idle(d, "failed"), "Penulisan soal terhenti. Tekan tambah soal untuk melanjutkan."
        d.voicing = False
    return d


def _idle(d: QuizDraft, empty: str = "draft") -> str:
    """Status saat AI tidak menulis: kuis yang sudah terbit tetap terbit, yang ditarik tetap ditarik."""
    return "published" if d.published_at else "withdrawn" if d.record_id else "draft" if d.items else empty


def _item(items: list[dict], iid: str) -> dict:
    x = next((i for i in items if i["id"] == iid), None)
    if x is None:
        raise _err(404, "item_not_found", "Soal tidak ditemukan di kuis ini")
    return x


def _open_item(d: QuizDraft, iid: str) -> tuple[list[dict], dict]:
    items = [dict(i) for i in d.items]
    x = _item(items, iid)
    if x.get("question_id"):
        raise _err(409, "already_published", "Soal ini sudah terbit. Ubah lewat halaman soalnya.")
    return items, x


# ------------------------------------------------------------------ isi soal

def _full_ja(x: dict) -> str | None:
    """Kalimat utuh soal ★ bila susunannya diketahui."""
    if x["kind"] != "sentence_order" or sorted(x.get("order") or []) != list(range(1, len(x["options"]) + 1)):
        return None
    parts = iter(x["order"])
    if len(_SLOT.findall(x["stem_ja"])) != len(x["options"]):
        return None
    return re.sub(r"[\s　]+", "", _SLOT.sub(lambda _: x["options"][next(parts) - 1], x["stem_ja"]))


def _star(x: dict) -> int | None:
    """Jawaban soal ★ dihitung dari susunannya, bukan dari tebakan AI."""
    slots = _SLOT.findall(x["stem_ja"])
    if _full_ja(x) is None or slots.count("★") != 1:
        return None
    return x["order"][slots.index("★")]


def issues(x: dict, twins: set[str]) -> list[Issue]:
    k = KINDS[x["kind"]]
    out: list[Issue] = []

    def add(code: str, level: str = "error") -> None:
        out.append(Issue(level=level, code=code))

    if not x["stem_ja"].strip():
        add("no_stem")
    opts = [_norm(o) for o in x["options"]]
    if len(opts) != k.options:
        add("option_count")
    if any(not o for o in opts):
        add("empty_option")
    elif len(set(opts)) < len(opts):
        add("same_options")
    if not 1 <= x["answer"] <= len(opts):
        add("no_answer")
    if k.target and (not x["target_text"] or _norm(x["target_text"]) not in _norm(x["stem_ja"])):
        add("no_target")
    if k.blank and not _BLANK.search(x["passage_ja"] if k.passage else x["stem_ja"]):
        add("no_blank")
    if x["kind"] == "sentence_order":
        slots = _SLOT.findall(x["stem_ja"])
        if len(slots) != 4 or slots.count("★") != 1:
            add("no_star")
        elif (star := _star(x)) is not None and star != x["answer"]:
            add("star_differs")
    if k.passage and not x["passage_ja"].strip():
        add("no_script" if k.category == "listening" else "no_passage")
    if k.category == "listening" and not x.get("audio"):
        add("no_audio")
    if not x["explanation_id"].strip():
        add("no_explanation", "warn")
    if x["key_check"]["state"] == "differ":
        add("key_differs", "warn")
    if _norm(x["passage_ja"] + x["stem_ja"]) in twins:
        add("already_exists", "warn")
    return out


def _twins(db: Session, d: QuizDraft) -> set[str]:
    """Soal yang isinya sama, di Question Bank atau dua kali di kuis ini."""
    texts = [_norm(x["passage_ja"] + x["stem_ja"]) for x in d.items]
    out = {t for t in texts if t and texts.count(t) > 1 and d.category != "vocabulary"}
    mine = {uuid.UUID(x["question_id"]) for x in d.items if x.get("question_id")}
    stems = {x["stem_ja"] for x in d.items if x["stem_ja"]}
    if stems:
        for qid, stem, passage in db.execute(select(Question.id, Question.stem_ja, Question.passage_ja).where(
                Question.deleted_at.is_(None), Question.stem_ja.in_(stems), Question.category == Category(d.category))):
            if qid not in mine:
                out.add(_norm((passage or "") + stem))
    return out


def _clean(q: QuizQuestion, kind: str) -> dict:
    """Soal dari AI menjadi butir draf: teksnya dirapikan dan urutan pilihannya diacak supaya kuncinya tidak berpola."""
    k = KINDS[kind]
    opts = [re.sub(r"^\s*(?:[1-6１-６][.．:：)）]|[①-⑥])\s*", "", o).strip() for o in q.options][:6]
    notes = [n.strip() for n in q.option_notes][:len(opts)]
    x = {"id": uuid.uuid4().hex[:12], "kind": kind, "prompt_ja": k.prompt, "passage_ja": q.passage_ja.strip() if k.passage else "",
         "stem_ja": q.stem_ja.strip(), "target_text": q.target_text.strip()[:64] if k.target else "", "options": opts,
         "answer": q.answer, "order": list(q.order) if kind == "sentence_order" else [], "translation_id": q.translation_id.strip(),
         "explanation_id": q.explanation_id.strip(), "option_notes": notes + [""] * (len(opts) - len(notes)), "key_point": q.key_point.strip(),
         "by_ai": True, "edited": False, "checked": False, "key_check": KeyCheck().model_dump(), "audio": None, "question_id": None}
    if (star := _star(x)) is not None:
        x["answer"] = star
    to = list(range(len(opts)))
    random.shuffle(to)      # to[i] = tempat lama pilihan ke-i yang baru
    x["options"], x["option_notes"] = [opts[i] for i in to], [x["option_notes"][i] for i in to]
    new = {old + 1: i + 1 for i, old in enumerate(to)}
    x["answer"] = new.get(x["answer"], 0)
    x["order"] = [new.get(o, 0) for o in x["order"]]
    return x


def _blank(kind: str) -> dict:
    k = KINDS[kind]
    return {"id": uuid.uuid4().hex[:12], "kind": kind, "prompt_ja": k.prompt, "passage_ja": "", "stem_ja": "", "target_text": "",
            "options": [""] * k.options, "answer": 1, "order": [], "translation_id": "", "explanation_id": "",
            "option_notes": [""] * k.options, "key_point": "", "by_ai": False, "edited": False, "checked": False,
            "key_check": KeyCheck().model_dump(), "audio": None, "question_id": None}


# ------------------------------------------------------------------ keluaran

def summary(d: QuizDraft) -> QuizSummary:
    return QuizSummary(id=d.id, title=d.title, exam=d.exam, jlpt_level=d.jlpt_level, category=d.category, status=d.status,
                       total=len(d.items), checked=sum(1 for x in d.items if x["checked"]),
                       published=sum(1 for x in d.items if x.get("question_id")), created_at=d.created_at, updated_at=d.updated_at)


def out(db: Session, d: QuizDraft) -> QuizOut:
    twins = _twins(db, d)
    title = None
    if d.source_material_id and (m := db.get(LearningMaterial, d.source_material_id)):
        title = _material_title(db, m)
    items = [ItemOut(**{k: x[k] for k in ("id", "kind", "prompt_ja", *_TEXTS, "options", "answer", "option_notes", "by_ai", "edited",
                                          "checked", "key_check", "question_id")},
                     full_ja=_full_ja(x), issues=[] if x.get("question_id") else issues(x, twins),
                     audio=AudioOut(asset_id=x["audio"]["asset_id"], seconds=x["audio"]["seconds"]) if x.get("audio") else None)
             for x in d.items]
    return QuizOut(**summary(d).model_dump(), kinds=d.kinds, topic=d.topic, has_source=bool(d.source_text), source_title=title,
                   difficulty=d.difficulty, wanted=d.wanted, voicing=d.voicing, error=d.error, model=d.model, record_id=d.record_id,
                   published_at=d.published_at, items=items)


def list_all(db: Session) -> list[QuizSummary]:
    return [summary(d) for d in db.scalars(select(QuizDraft).order_by(QuizDraft.updated_at.desc()).limit(200))]


def setup() -> QuizSetup:
    from app.core.config import get_settings
    return QuizSetup(ai=get_settings().resolved_ai_provider != "none", voice=tts.enabled(),
                     kinds={e: {c: kinds_for(e, c.value) for c in Category} for e in ("jlpt", "jft")})


def student_ready():
    """Syarat SQL: soal yang benar-benar bisa dikerjakan siswa sekarang."""
    return and_(
        Question.deleted_at.is_(None), or_(Question.owner_id.is_(None), question_service.published_question_clause()),
        or_(Question.category != Category.LISTENING, Question.audio_asset_id.is_not(None)),
        Question.verification_status != VerificationStatus.REJECTED,
        Question.answer_origin.in_([AnswerOrigin.SOURCE_DOCUMENT, AnswerOrigin.USER_VERIFIED]),
        select(QuestionOption.id).where(QuestionOption.question_id == Question.id, QuestionOption.is_correct.is_(True)).exists())


def shelf(db: Session) -> list[ShelfCell]:
    """Soal yang benar-benar bisa dikerjakan siswa, per ujian, level, dan kelas."""
    from app.services import exam_program
    from app.services.practice_service import question_level
    jft, level = exam_program.is_jft(db).label("jft"), question_level().label("level")
    rows = select(jft, level, Question.category.label("category")).where(student_ready()).subquery()
    return [ShelfCell(exam="jft" if j else "jlpt", level=lv, category=c, questions=n) for j, lv, c, n in db.execute(
        select(rows.c.jft, rows.c.level, rows.c.category, func.count()).group_by(rows.c.jft, rows.c.level, rows.c.category))]


# ------------------------------------------------------------------ bahan dari materi yang sudah diimpor

def _material_title(db: Session, m: LearningMaterial) -> str:
    from app.models import Document
    if m.title:
        return m.title
    f = db.get(Document, m.document_id) if m.document_id else db.get(MediaAsset, m.media_asset_id)
    return getattr(f, "original_filename", None) or getattr(f, "title", None) or ""


def material_text(db: Session, admin: User, mid: uuid.UUID) -> str:
    """Isi materi yang sudah diproses: teks hasil baca dokumen, atau naskah audionya."""
    from app.services.content_studio_service import own_material
    m = own_material(db, admin, mid)
    if m.document_id:
        text = db.scalar(select(ExtractionJob.raw_text).where(ExtractionJob.document_id == m.document_id, ExtractionJob.raw_text.is_not(None))
                         .order_by(ExtractionJob.created_at.desc()).limit(1))
    else:
        text = db.scalar(select(MediaAsset.transcript_ja).where(MediaAsset.id == m.media_asset_id))
    text = (text or "").strip()
    if not text:
        raise _err(422, "material_not_read", "Materi ini belum punya teks. Proses materinya dulu, lalu buat soalnya.")
    return text[:SOURCE_CHARS]


# ------------------------------------------------------------------ menulis dengan AI

def create(db: Session, admin: User, body: QuizIn) -> QuizDraft:
    if body.count:
        from app.services.ai_service import ensure_ai
        ensure_ai(db, admin)
    source = body.source_text.strip()
    if body.source_material_id:
        source = material_text(db, admin, body.source_material_id)
    # Judul JFT selalu memuat kata JFT, sama dengan foldernya
    place = f"JFT {CLASS_JA[body.category.value]}" if body.exam == "jft" else f"{CLASS_JA[body.category.value]} N{body.jlpt_level}"
    title = " ".join(body.title.split()) or " · ".join(x for x in (f"Kuis {place}", " ".join(body.topic.split())[:60]) if x)
    d = QuizDraft(created_by=admin.id, title=title[:120], exam=body.exam, jlpt_level=body.jlpt_level, category=body.category.value,
                  kinds=body.kinds, topic=" ".join(body.topic.split()), source_text=source, source_material_id=body.source_material_id,
                  difficulty=body.difficulty, status="writing" if body.count else "draft", wanted=body.count,
                  items=[] if body.count else [_blank(body.kinds[0])])
    db.add(d)
    db.flush()
    audit.record(db, "quiz.created", admin.id, "quiz_draft", str(d.id), meta={"count": body.count, "category": d.category})
    return d


def more(db: Session, admin: User, did: uuid.UUID, count: int) -> QuizDraft:
    from app.services.ai_service import ensure_ai
    ensure_ai(db, admin)
    d = get(db, did, lock=True)
    _not_busy(d)
    if len(d.items) + count > MAX_ITEMS:
        raise _err(422, "too_many", f"Satu kuis paling banyak {MAX_ITEMS} soal.")
    d.status, d.error, d.wanted = "writing", None, len(d.items) + count
    return d


def _not_busy(d: QuizDraft) -> None:
    if d.status == "writing":
        raise _err(409, "writing", "AI masih menulis soal. Tunggu sampai selesai.")
    if d.voicing:
        raise _err(409, "voicing", "Audio masih dibuat. Tunggu sampai selesai.")


def _used(d: QuizDraft) -> list[str]:
    return [(x["target_text"] or x["stem_ja"] if KINDS[x["kind"]].target else x["passage_ja"][:60] or x["stem_ja"])[:80] for x in d.items][-MAX_ITEMS:]


def _write(db: Session, user: User, d: QuizDraft, kinds: list[str], note: str = "", question: str = "") -> tuple[list[dict], str]:
    from app.services.ai_service import _call
    res, usage = _call(db, user, system=WRITE_SYSTEM, schema=QuizBatch, prompt_version=QUIZ_VERSION, purpose="quiz_write",
                       content=write_prompt(kinds=kinds, exam=d.exam, level=d.jlpt_level, difficulty=d.difficulty, topic=d.topic,
                                            source=d.source_text, used=_used(d), note=note.strip(), question=question))
    made = [_clean(q, kind) for q, kind in zip(res.questions, kinds, strict=False)]
    # Soal yang tidak bisa dipakai sama sekali dibuang, bukan disodorkan ke guru
    made = [x for x in made if x["stem_ja"] and x["answer"] and len(x["options"]) == KINDS[x["kind"]].options]
    return made, usage.model


def check_keys(db: Session, user: User, items: list[dict], attachments: list[Attachment] | None = None) -> None:
    """AI mengerjakan soalnya lagi tanpa kunci. Gagal memeriksa = ditulis belum diperiksa, soalnya tetap ada."""
    from app.services.ai_service import _call
    if not items:
        return
    try:
        res, _ = _call(db, user, system=CHECK_SYSTEM, content=check_prompt(items), schema=QuizCheck, prompt_version=QUIZ_CHECK_VERSION,
                       purpose="quiz_check", attachments=attachments)
    except HTTPException as e:
        log.warning("kuis: kunci belum bisa diperiksa (%s)", _message(e))
        return
    found = {a.n: a for a in res.answers}
    for n, x in enumerate(items, 1):
        if (a := found.get(n)) is None:
            continue
        others = sorted({o for o in a.others if 1 <= o <= len(x["options"]) and o != x["answer"]})
        good = a.answer == x["answer"] and not others
        x["key_check"] = KeyCheck(state="match" if good else "differ", answer=a.answer or None, others=others, problem=a.problem.strip()[:400]).model_dump()


def run_writing(did: uuid.UUID, user_id: uuid.UUID, note: str = "") -> None:
    """Latar belakang dengan sesi sendiri. Setiap kelompok soal langsung disimpan, jadi halaman melihat kemajuan yang nyata."""
    from app.db.session import SessionLocal
    empty = 0
    while True:
        with SessionLocal() as db:
            d, user = db.get(QuizDraft, did), db.get(User, user_id)
            if d is None or user is None or d.status != "writing":
                return
            left, error, made, model = d.wanted - len(d.items), None, [], None
            if left > 0 and empty < 2:
                start = len(d.items)
                kinds = [d.kinds[(start + i) % len(d.kinds)] for i in range(min(BATCH, left))]
                try:
                    made, model = _write(db, user, d, kinds, note)
                    check_keys(db, user, made)
                    empty = 0 if made else empty + 1
                except HTTPException as e:
                    error = _message(e)
                except Exception as e:  # noqa: BLE001 - status harus selalu selesai
                    log.exception("kuis %s gagal ditulis", did)
                    error = f"Soal gagal ditulis ({type(e).__name__})"
            db.commit()     # catatan pemakaian AI
            d = get(db, did, lock=True)
            d.items = [*d.items, *made]
            d.model = model or d.model
            d.updated_at = datetime.now(UTC)
            done = len(d.items) >= d.wanted
            if error or done or empty >= 2:
                if not done:
                    d.error = error or "AI tidak menghasilkan soal yang bisa dipakai. Coba ubah topiknya."
                d.status = _idle(d, "failed")
                db.commit()
                return
            db.commit()


# ------------------------------------------------------------------ meninjau

def patch(db: Session, did: uuid.UUID, body: QuizPatch) -> QuizDraft:
    d = get(db, did, lock=True)
    if d.record_id:
        raise _err(409, "already_published", "Kuis sudah terbit. Nama dan levelnya tidak bisa diubah lagi.")
    d.title, d.jlpt_level = " ".join(body.title.split()), body.jlpt_level
    return d


def add_blank(db: Session, did: uuid.UUID, kind: str) -> QuizDraft:
    d = get(db, did, lock=True)
    _not_busy(d)
    if kind not in kinds_for(d.exam, d.category):
        raise _err(422, "wrong_kind", "Jenis soal tidak cocok dengan kelas kuis ini.")
    if len(d.items) >= MAX_ITEMS:
        raise _err(422, "too_many", f"Satu kuis paling banyak {MAX_ITEMS} soal.")
    d.items = [*d.items, _blank(kind)]
    if d.status == "failed":
        d.status, d.error = "draft", None
    return d


def edit(db: Session, did: uuid.UUID, iid: str, body: ItemIn) -> QuizDraft:
    d = get(db, did, lock=True)
    items, x = _open_item(d, iid)
    if body.kind not in kinds_for(d.exam, d.category):
        raise _err(422, "wrong_kind", "Jenis soal tidak cocok dengan kelas kuis ini.")
    new = {**{k: getattr(body, k).strip() for k in _TEXTS}, "kind": body.kind, "prompt_ja": KINDS[body.kind].prompt, "options": body.options,
           "answer": min(body.answer, len(body.options)), "option_notes": (body.option_notes + [""] * len(body.options))[:len(body.options)]}
    before = {k: x[k] for k in new}
    if new != before:
        asked = ("kind", "passage_ja", "stem_ja", "target_text", "options", "answer")
        if any(new[k] != before[k] for k in asked):
            x["key_check"] = KeyCheck().model_dump()
        if any(new[k] != before[k] for k in ("kind", "stem_ja", "options")):
            x["order"] = []
        if any(new[k] != before[k] for k in ("passage_ja", "stem_ja")):
            _drop_audio(db, x)
        x.update(new, edited=True, checked=False)
        d.items = items
    return d


def remove(db: Session, did: uuid.UUID, iid: str) -> QuizDraft:
    d = get(db, did, lock=True)
    items, x = _open_item(d, iid)
    _drop_audio(db, x)
    d.items = [i for i in items if i is not x]
    return d


def rewrite(db: Session, admin: User, did: uuid.UUID, iid: str, note: str) -> QuizDraft:
    """Ganti satu soal dengan soal baru dari AI. Soal lama tetap ada sampai penggantinya jadi."""
    d = get(db, did)
    _not_busy(d)
    _, x = _open_item(d, iid)
    text = "\n".join([x["passage_ja"], x["stem_ja"], *x["options"]]).strip()
    made, model = _write(db, admin, d, [x["kind"]], note, text)
    if not made:
        raise _err(502, "ai_empty", "AI belum memberi soal yang bisa dipakai. Coba lagi atau ubah permintaannya.")
    check_keys(db, admin, made)
    db.commit()
    d = get(db, did, lock=True)
    items, x = _open_item(d, iid)
    _drop_audio(db, x)
    d.items = [{**made[0], "id": iid} if i is x else i for i in items]
    d.model = model
    return d


def recheck(db: Session, admin: User, did: uuid.UUID) -> QuizDraft:
    """Periksa kunci soal yang belum diperiksa, misalnya setelah diubah guru."""
    d = get(db, did)
    _not_busy(d)
    todo = [dict(x) for x in d.items if not x.get("question_id") and x["key_check"]["state"] == "none" and x["stem_ja"] and all(x["options"])]
    if not todo:
        raise _err(409, "nothing_to_check", "Semua kunci sudah diperiksa.")
    from app.services.ai_service import ensure_ai
    ensure_ai(db, admin)
    for i in range(0, len(todo), BATCH * 2):
        check_keys(db, admin, todo[i:i + BATCH * 2])
    if all(x["key_check"]["state"] == "none" for x in todo):
        raise _err(502, "check_failed", "Kunci belum bisa diperiksa AI. Coba lagi sebentar.")
    db.commit()
    d = get(db, did, lock=True)
    done = {x["id"]: x for x in todo}
    # Hanya soal yang isinya belum berubah selama AI memeriksa
    d.items = [{**x, "key_check": done[x["id"]]["key_check"]} if x["id"] in done and all(
        x[k] == done[x["id"]][k] for k in ("stem_ja", "passage_ja", "options", "answer")) else x for x in d.items]
    return d


def mark(db: Session, did: uuid.UUID, ids: list[str], checked: bool) -> QuizDraft:
    d = get(db, did, lock=True)
    items, twins = [dict(i) for i in d.items], _twins(db, d)
    for iid in ids:
        x = _item(items, iid)
        if x.get("question_id"):
            continue
        if checked and any(i.level == "error" for i in issues(x, twins)):
            raise _err(422, "item_has_errors", "Soal yang masih punya kesalahan belum bisa ditandai sudah diperiksa.")
        x["checked"] = checked
    d.items = items
    return d


# ------------------------------------------------------------------ suara soal mendengar

def _lines(x: dict) -> list[tuple[str, str]]:
    """(suara, ucapan) dari naskah. Pertanyaannya dibacakan sesudah percakapan, seperti di ujian."""
    out: list[tuple[str, str]] = []
    for raw in x["passage_ja"].splitlines():
        m = re.match(r"^\s*(男|女|ナレーター)[の\s　]*(?:人)?[：:]\s*", raw)
        text = raw[m.end():].strip() if m else raw.strip()
        if text:
            out.append(("female" if m and m.group(1) == "女" else "male", text))
    if x["kind"] != "quick_response":
        out.append(("male", x["stem_ja"]))
    return out


def _voice(x: dict, level: str | None) -> tuple[bytes, float]:
    import io

    import numpy as np
    import soundfile as sf

    from app.services import speech
    chunks = [np.zeros(int(speech.RATE * 0.3), dtype="float32")]
    lines = _lines(x)
    for i, (voice, text) in enumerate(lines):
        if i == len(lines) - 1 and i:
            chunks.append(np.zeros(int(speech.RATE * 0.9), dtype="float32"))
        chunks += [*speech.pieces(text, "ja", voice, level=level), np.zeros(int(speech.RATE * 0.35), dtype="float32")]
    data = np.concatenate(chunks)
    buf = io.BytesIO()
    sf.write(buf, data, speech.RATE, format="MP3", subtype="MPEG_LAYER_III")
    return buf.getvalue(), round(len(data) / speech.RATE, 1)


def _drop_audio(db: Session, x: dict) -> None:
    """Audio soal yang diubah atau dihapus tidak dipakai lagi, jadi berkasnya ikut dihapus. Audio soal yang terbit tetap ada."""
    from app.services.storage import StorageError, get_storage
    if not x.get("audio") or x.get("question_id"):
        return
    a = db.get(MediaAsset, uuid.UUID(x["audio"]["asset_id"]))
    x["audio"] = None
    if a is not None:
        db.delete(a)
        try:
            get_storage(a.storage_backend).delete(a.storage_key)
        except StorageError:
            log.warning("audio kuis %s belum terhapus dari penyimpanan", a.id)


def start_voice(db: Session, did: uuid.UUID) -> QuizDraft:
    d = get(db, did, lock=True)
    _not_busy(d)
    if d.category != "listening":
        raise _err(422, "not_listening", "Hanya soal mendengar yang memakai audio.")
    if not tts.enabled():
        raise _err(503, "voice_off", "Mesin suara server belum aktif, jadi audionya belum bisa dibuat.")
    if not any(_needs_voice(x) for x in d.items):
        raise _err(409, "nothing_to_voice", "Semua soal sudah punya audio.")
    d.voicing, d.error, d.updated_at = True, None, datetime.now(UTC)
    return d


def _needs_voice(x: dict) -> bool:
    return bool(not x.get("question_id") and not x.get("audio") and x["passage_ja"] and x["stem_ja"])


def run_voice(did: uuid.UUID, user_id: uuid.UUID) -> None:
    from app.core.config import get_settings
    from app.db.session import SessionLocal
    from app.services.storage import get_storage
    failed: set[str] = set()
    while True:
        with SessionLocal() as db:
            d = db.get(QuizDraft, did)
            if d is None or not d.voicing:
                return
            x = next((i for i in d.items if _needs_voice(i) and i["id"] not in failed), None)
            made = None
            db.commit()     # jangan menahan koneksi selama suara dibuat
            if x is not None:
                try:
                    data, seconds = _voice(x, "jft" if d.exam == "jft" else str(d.jlpt_level or ""))
                    name = f"{AUDIO_FILE}{hashlib.sha256(data).hexdigest()[:12]}.mp3"
                    backend = get_settings().resolved_storage_backend
                    key = get_storage(backend).put(user_id, name, data)
                    made = MediaAsset(owner_id=user_id, kind=MediaKind.AUDIO, title=f"{d.title} · audio"[:160], filename=name, mime_type="audio/mpeg",
                                      size_bytes=len(data), storage_backend=backend, storage_key=key, duration_seconds=seconds, note="Suara dibuat mesin")
                    db.add(made)
                    db.flush()
                except Exception as e:  # noqa: BLE001 - soal lain tetap dibuatkan
                    log.warning("kuis %s: audio gagal (%s)", did, type(e).__name__)
                    db.rollback()
                    failed.add(x["id"])
            d = get(db, did, lock=True)
            if made is not None:
                d.items = [{**i, "audio": {"asset_id": str(made.id), "seconds": made.duration_seconds}} if i["id"] == x["id"] and all(
                    i[k] == x[k] for k in ("passage_ja", "stem_ja")) else i for i in d.items]
            d.updated_at = datetime.now(UTC)
            if x is None:
                d.voicing = False
                if failed:
                    d.error = f"Audio {len(failed)} soal gagal dibuat. Coba lagi sebentar."
                db.commit()
                return
            db.commit()


# ------------------------------------------------------------------ menerbitkan

def _folder(db: Session, admin: User, d: QuizDraft) -> uuid.UUID:
    parent = None
    for name in (FOLDER[d.exam], "Kuis", CLASS_JA[d.category]):
        f = db.scalar(select(QuestionBankFolder).where(func.lower(QuestionBankFolder.name) == name.lower(),
                                                       QuestionBankFolder.parent_id.is_(None) if parent is None else QuestionBankFolder.parent_id == parent))
        parent = (f or qb.create_folder(db, admin, QBFolderIn(name=name, parent_id=parent))).id
    return parent


def _patterns(db: Session, d: QuizDraft) -> list[uuid.UUID]:
    """Topik yang sama persis dengan satu pola Grammar Library ditautkan, jadi pulang ke pelajarannya tepat."""
    if d.category != "grammar" or not d.topic:
        return []
    return list(db.scalars(select(GrammarPattern.id).where(GrammarPattern.normalized == normalize(d.topic), GrammarPattern.owner_id.is_(None)).limit(1)))


def publish(db: Session, admin: User, did: uuid.UUID) -> QuizDraft:
    from app.services.ai_service import _upsert
    d = get(db, did, lock=True)
    _not_busy(d)
    twins = _twins(db, d)
    items = [dict(x) for x in d.items]
    ready = [x for x in items if x["checked"] and not x.get("question_id") and not any(i.level == "error" for i in issues(x, twins))]
    if not ready and d.status != "withdrawn":
        raise _err(422, "nothing_ready", "Belum ada soal yang ditandai sudah diperiksa.")
    record, _ = qb.ensure_collection(db, admin.id, f"quiz:{d.id}", d.title, admin.id, "quiz_draft")
    if d.record_id is None:
        record.jlpt_level, record.folder_id = d.jlpt_level, _folder(db, admin, d)
    d.record_id = record.id
    patterns = _patterns(db, d)
    for x in ready:
        k = KINDS[x["kind"]]
        generated = {} if x["edited"] or not x["by_ai"] else {"translation_id": "ai_generated", "explanation": "ai_generated"}
        q = question_service.create_question(db, admin, QuestionIn(
            category=Category(k.category), question_type=x["kind"], prompt_ja=x["prompt_ja"], stem_ja=x["stem_ja"],
            target_text=x["target_text"] or None, passage_ja=x["passage_ja"] or None, options=[{"text_ja": o} for o in x["options"]],
            correct_position=x["answer"], difficulty=d.difficulty, translation_id=x["translation_id"] or None, explanation=x["explanation_id"] or None,
            grammar_ids=[uuid.UUID(x["grammar_id"])] if x.get("grammar_id") else patterns, verification_status=VerificationStatus.VERIFIED, generated_fields=generated,
            audio_asset_id=x["audio"]["asset_id"] if x.get("audio") else None, change_note="Dari kuis Tambah Materi"),
            source_type=SourceType.MANUAL, answer_origin=AnswerOrigin.USER_VERIFIED)
        db.add(QuestionBankRecordQuestion(question_id=q.id, record_id=record.id, origin="manual"))
        origin = ContentOrigin.AI_GENERATED if generated else ContentOrigin.USER
        made_by = {"model": d.model, "prompt_version": QUIZ_VERSION} if generated else {}
        notes = [{"position": i, "note_id": n} for i, n in enumerate(x["option_notes"], 1) if n]
        if notes:
            _upsert(db, admin, q, ExplanationKind.DISTRACTORS, {"options": notes, "answer_position": x["answer"], "key_status": "verified"}, origin, **made_by)
        if x["key_point"]:
            _upsert(db, admin, q, ExplanationKind.EXAM_STRATEGY, {"text": "", "key_points": [x["key_point"]]}, origin, **made_by)
        _upsert(db, admin, q, ExplanationKind.FURIGANA, furigana.for_question(q.prompt_ja, q.stem_ja, q.passage_ja, x["options"]), ContentOrigin.ANALYZER, language="ja")
        x["question_id"] = str(q.id)
    d.items = items
    db.flush()
    for dest in ("learning_material", "media_library"):
        res = qb.transfer(db, admin, TransferIn(record_ids=[record.id], destination=dest, idempotency_key=f"quiz-{uuid.uuid4().hex}"))
        if res.failed:
            raise _err(409, "publish_failed", res.results[0].message or "Kuis belum bisa diterbitkan.")
    d.status, d.error, d.published_at = "published", None, datetime.now(UTC)
    audit.record(db, "quiz.published", admin.id, "quiz_draft", str(d.id), meta={"questions": len(ready), "record_id": str(record.id)})
    return d


def withdraw(db: Session, admin: User, did: uuid.UUID) -> QuizDraft:
    """Tarik dari siswa. Soalnya tetap di Question Bank dan bisa diterbitkan lagi."""
    d = get(db, did, lock=True)
    _not_busy(d)
    if d.status != "published" or d.record_id is None:
        raise _err(409, "not_published", "Kuis ini belum terbit.")
    for dest in ("learning_material", "media_library"):
        qb.transfer(db, admin, TransferIn(record_ids=[d.record_id], destination=dest, action="withdraw", idempotency_key=f"quiz-{uuid.uuid4().hex}"))
    d.status, d.published_at = "withdrawn", None
    audit.record(db, "quiz.withdrawn", admin.id, "quiz_draft", str(d.id))
    return d


def delete(db: Session, admin: User, did: uuid.UUID) -> None:
    d = get(db, did, lock=True)
    if d.status == "published":
        raise _err(409, "published", "Tarik kuisnya dari siswa dulu.")
    if any(x.get("question_id") for x in d.items) and db.get(QuestionBankRecord, d.record_id or uuid.uuid4()) is not None:
        raise _err(409, "in_question_bank", "Soalnya sudah ada di bank soal, jadi kuis ini tidak bisa dihapus. Selama ditarik, siswa tidak melihatnya.")
    for x in d.items:
        _drop_audio(db, x)
    audit.record(db, "quiz.deleted", admin.id, "quiz_draft", str(d.id), meta={"title": d.title})
    db.delete(d)
