"""Layanan alat baca kelas: furigana (SudachiPy, tanpa AI), terjemahan per kalimat dan Comprehensive Explanation (AI).

Hasil AI disimpan di cache memori proses (LRU kecil) agar membuka slide yang sama tidak memanggil AI lagi.
"""
import hashlib
import re
import threading
import uuid
from collections import OrderedDict

from sqlalchemy.orm import Session

from app.ai.study_reader import (
    EXPLAIN_SYSTEM, LANG_NAME, READER_EXPLAIN_PROMPT_VERSION, READER_TRANSLATE_PROMPT_VERSION, TRANSLATE_SYSTEM,
    ComprehensiveExplanation, ReaderTranslation,
)
from app.models import User
from app.services import furigana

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


class _LRU:
    def __init__(self, size: int):
        self.size, self.data, self.lock = size, OrderedDict(), threading.Lock()

    def get(self, k):
        with self.lock:
            if k in self.data:
                self.data.move_to_end(k)
                return self.data[k]
        return None

    def put(self, k, v):
        with self.lock:
            self.data[k] = v
            self.data.move_to_end(k)
            while len(self.data) > self.size:
                self.data.popitem(last=False)


_translations = _LRU(512)
_explanations = _LRU(256)


def _key(*parts: str) -> str:
    return hashlib.sha256("\x1f".join(parts).encode("utf-8")).hexdigest()


def reader(db: Session, user: User, *, text: str, translate: bool, lang: str) -> dict:
    sents = split_sentences(text[:MAX_TEXT])
    for s in sents:
        s["tokens"] = furigana.tokens(s["ja"])
        s["translation"] = None
    if translate and sents:
        k = _key("tr", READER_TRANSLATE_PROMPT_VERSION, lang, *(s["ja"] for s in sents))
        tr = _translations.get(k)
        if tr is None:
            from app.services.ai_service import _call
            body = "\n".join(f"{i + 1}. {s['ja'].strip()}" for i, s in enumerate(sents))
            res, _ = _call(db, user, system=TRANSLATE_SYSTEM,
                           content=f"Bahasa target: {LANG_NAME[lang]}\n<sentences>\n{body}\n</sentences>",
                           schema=ReaderTranslation, prompt_version=READER_TRANSLATE_PROMPT_VERSION,
                           purpose="reader_translate")
            tr = [str(x).strip() for x in res.translations][: len(sents)]
            tr += [""] * (len(sents) - len(tr))
            _translations.put(k, tr)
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
    k = _key("ex", READER_EXPLAIN_PROMPT_VERSION, lang, passage, qblock)
    hit = _explanations.get(k)
    if hit is not None:
        return hit
    content = f"Bahasa penjelasan: {LANG_NAME[lang]}\n<passage>\n{passage}\n</passage>\n{qblock}"
    res, _ = _call(db, user, system=EXPLAIN_SYSTEM, content=content, schema=ComprehensiveExplanation,
                   prompt_version=READER_EXPLAIN_PROMPT_VERSION, purpose="reader_explain")
    _explanations.put(k, res)
    return res
