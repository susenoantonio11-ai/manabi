"""Asal-usul kanji (字源) untuk Kanji Learning.

Sumber: bagian "Glyph origin" English Wiktionary (https://en.wiktionary.org), lisensi CC BY-SA 4.0. Teks disimpan
apa adanya di app/data/kanji_origin.json bersama nomor revisi halaman, jadi setiap kutipan bisa dilacak ke versi
aslinya. Perubahan hanya format: HTML menjadi teks biasa, tabel bentuk historis dan catatan kaki dipisah.
Tidak ada etimologi yang dikarang: kanji tanpa data = status kosong yang jujur di UI.
Terjemahan ke bahasa learner memakai AI (label AI di UI), di-cache di memori proses.
"""
import hashlib
import json
import threading
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

from sqlalchemy.orm import Session

from app.ai.kanji_origin import KANJI_ORIGIN_PROMPT_VERSION, ORIGIN_SYSTEM, KanjiOriginTranslation
from app.ai.study_reader import LANG_NAME
from app.models import User
from app.schemas.kanji_library import KanjiOriginOut, OriginPart, OriginTranslateOut

DATA = Path(__file__).resolve().parent.parent / "data" / "kanji_origin.json"
LICENSE = "CC BY-SA 4.0"
SOURCE_NAME = "Wiktionary, bagian Glyph origin"
CHANGES = ("Diambil apa adanya dari bagian \"Glyph origin\" halaman Wiktionary pada nomor revisi yang tertera. "
           "Perubahan: HTML diubah menjadi teks biasa, tabel bentuk historis tidak disertakan, catatan kaki dipisah.")


@lru_cache(maxsize=1)
def _load() -> dict:
    try:
        return json.loads(DATA.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"meta": {}, "entries": {}}


def entries() -> dict[str, dict]:
    return _load().get("entries", {})


def _part(ch: str, p: dict | None) -> OriginPart | None:
    if not p or not p.get("text"):
        return None
    return OriginPart(character=ch, text=p["text"], section=p.get("section", ""), revision_id=int(p["rev"]),
                      url=f"https://en.wiktionary.org/w/index.php?title={quote(ch)}&oldid={int(p['rev'])}")


def get(ch: str) -> KanjiOriginOut:
    e = entries().get(ch) or {}
    v = e.get("variant") or {}
    meta = _load().get("meta", {})
    return KanjiOriginOut(main=_part(ch, e.get("main")), variant=_part(v.get("char", ""), v) if v.get("char") else None,
                          references=list(e.get("refs", [])), license=LICENSE, source_name=SOURCE_NAME, changes=CHANGES,
                          retrieved_on=meta.get("retrieved_on", ""))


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


_cache = _LRU(1024)


def _tr(db: Session, user: User, text: str, lang: str) -> str:
    k = hashlib.sha256("\x1f".join((KANJI_ORIGIN_PROMPT_VERSION, lang, text)).encode()).hexdigest()
    hit = _cache.get(k)
    if hit is not None:
        return hit
    from app.services.ai_service import _call
    res, _ = _call(db, user, system=ORIGIN_SYSTEM, content=f"Bahasa target: {LANG_NAME[lang]}\n<origin>\n{text}\n</origin>",
                   schema=KanjiOriginTranslation, prompt_version=KANJI_ORIGIN_PROMPT_VERSION, purpose="kanji_origin")
    out = res.text.strip()
    _cache.put(k, out)
    return out


def translate(db: Session, user: User, o: KanjiOriginOut, lang: str) -> OriginTranslateOut:
    return OriginTranslateOut(main=_tr(db, user, o.main.text, lang) if o.main else None,
                              variant=_tr(db, user, o.variant.text, lang) if o.variant else None, lang=lang)
