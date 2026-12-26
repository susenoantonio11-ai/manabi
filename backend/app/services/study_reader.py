"""Layanan alat baca kelas: furigana (SudachiPy, tanpa AI), terjemahan per kalimat dan Comprehensive Explanation (AI).

Hasil AI disimpan permanen (services/ai_store.py), jadi AI hanya dipanggil sekali per teks per bahasa untuk semua siswa.
"""
import re
import uuid

from sqlalchemy.orm import Session

from app.ai.study_reader import (
    EXPLAIN_SYSTEM, LANG_NAME, READER_EXPLAIN_PROMPT_VERSION, READER_TRANSLATE_PROMPT_VERSION, TRANSLATE_SYSTEM,
    ComprehensiveExplanation, ReaderTranslation,
)
from app.models import User
from app.services import ai_store, furigana
from app.services.video_board import japanese

MAX_TEXT = 12000
_SENT = re.compile(r"[^。！？!?]*[。！？!?」』）)]*")


def split_sentences(text: str) -> list[dict]:
    """Pecah teks menjadi kalimat dengan nomor paragraf. Baris kosong = paragraf kosong (dipertahankan)."""
    out: list[dict] = []
    for p, line in enumerate(text.replace("\r\n", "\n").split("\n")):
        if not line.strip():
            continue
        parts = [m.group(0) for m in _SENT.finditer(line) if m.group(0)]
        for s in parts or [line]:
            if s.strip():
                out.append({"para": p, "ja": s})
    return out


def reader(db: Session, user: User, *, text: str, translate: bool, lang: str) -> dict:
    sents = split_sentences(text[:MAX_TEXT])
    for s in sents:
        s["tokens"] = furigana.tokens(s["ja"])
        s["translation"] = None
    if translate and sents:
        def make():
            from app.services.ai_service import _call
            body = "\n".join(f"{i + 1}. {s['ja'].strip()}" for i, s in enumerate(sents))
            res, usage = _call(db, user, system=TRANSLATE_SYSTEM,
                               content=f"Bahasa target: {LANG_NAME[lang]}\n<sentences>\n{body}\n</sentences>",
                               schema=ReaderTranslation, prompt_version=READER_TRANSLATE_PROMPT_VERSION,
                               purpose="reader_translate")
            tr = [str(x).strip() for x in res.translations]
            # Jumlah berbeda = terjemahan bisa bergeser ke kalimat lain, jangan sampai tersimpan selamanya
            complete = len(tr) == len(sents) and all(t or not japanese(s["ja"]) for s, t in zip(sents, tr, strict=True))
            return {"lines": (tr + [""] * len(sents))[: len(sents)]}, usage.model, complete

        tr = ai_store.once(db, "reader_translate", READER_TRANSLATE_PROMPT_VERSION, lang, [s["ja"] for s in sents], make)["lines"]
        for s, t in zip(sents, tr, strict=True):
            s["translation"] = t or None
    return {"sentences": sents, "analyzer": "sudachipy/small"}


def explain(db: Session, user: User, *, text: str, question_id: uuid.UUID | None, lang: str) -> ComprehensiveExplanation:
    from app.ai.enrichment import question_block
    from app.services.ai_service import _answer, _call
    from app.services.question_service import get_visible
    qblock = ""
    if question_id:
        q = get_visible(db, user, question_id)
        pos, status = _answer(q)
        qblock = question_block(prompt=q.prompt_ja, passage=None, stem=q.stem_ja, target=q.target_text,
                                options=[o.text_ja for o in sorted(q.options, key=lambda o: o.position)],
                                answer_position=pos, answer_status=status)
    passage = text[:MAX_TEXT]

    def make():
        content = f"Bahasa penjelasan: {LANG_NAME[lang]}\n<passage>\n{passage}\n</passage>\n{qblock}"
        res, usage = _call(db, user, system=EXPLAIN_SYSTEM, content=content, schema=ComprehensiveExplanation,
                           prompt_version=READER_EXPLAIN_PROMPT_VERSION, purpose="reader_explain")
        return res.model_dump(), usage.model, bool(res.summary.strip())

    return ComprehensiveExplanation(**ai_store.once(db, "reader_explain", READER_EXPLAIN_PROMPT_VERSION, lang, [passage, qblock], make))
