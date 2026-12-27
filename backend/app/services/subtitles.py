"""Subtitle video pembahasan Sensei dalam bahasa pilihan siswa (docs/102).

Suara, ucapan, dan papan tidak berubah. Terjemahan dibuat AI saat pertama kali diminta, disimpan, lalu dipakai semua siswa.
Satu permintaan mengerjakan paling banyak CHUNK kalimat, jadi subtitle muncul bertahap dan tidak ada permintaan yang lama."""
import re
import uuid
from typing import Literal

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.study_reader import LANG_NAME
from app.ai.subtitles import SUBTITLE_PROMPT_VERSION, SUBTITLE_SYSTEM, Subtitles
from app.models import ExplainerSubtitle, User
from app.schemas.subtitle import SubtitlesOut
from app.services import furigana
from app.services.ai_service import _call, _err
from app.services.video_board import japanese

CHUNK = 30
# Huruf ini memakan token jauh lebih banyak, jadi jawaban 30 kalimat terpotong di layanan AI
SMALL = {"my": 8, "km": 8, "ne": 12, "th": 15}
CONTEXT = 4
EXACT = "Teks video ini adalah naskah asli yang dibacakan, jadi tidak ada salah dengar. Terjemahkan persis isinya.\n"
_LATIN = re.compile(r"[A-Za-zÀ-ɏ]{2,}")


def _only_japanese(text: str) -> bool:
    return japanese(text) and not _LATIN.search(text)


def _find(db: Session, owner: dict, lang: str) -> dict:
    x = db.scalar(select(ExplainerSubtitle).filter_by(**owner, lang=lang).execution_options(populate_existing=True))
    return dict(x.lines) if x and x.version == SUBTITLE_PROMPT_VERSION else {}


def _save(db: Session, owner: dict, lang: str, lines: dict) -> None:
    x = db.scalar(select(ExplainerSubtitle).filter_by(**owner, lang=lang))
    if x is None:
        x = ExplainerSubtitle(**owner, lang=lang)
        db.add(x)
    x.version, x.lines = SUBTITLE_PROMPT_VERSION, lines
    db.commit()


def needed(texts: list[str], lang: str) -> list[str]:
    """Kalimat yang perlu diterjemahkan ke bahasa itu, tanpa ulangan. Contoh Jepang tidak perlu subtitle Jepang."""
    return list(dict.fromkeys(t for t in texts if t.strip() and not (lang == "ja" and _only_japanese(t))))


def calls(missing: int, lang: str) -> int:
    """Perkiraan permintaan AI untuk sekian kalimat."""
    size = SMALL.get(lang, CHUNK)
    return (missing + size - 1) // size


def _mine(db: Session, owner_id: uuid.UUID, lang: str) -> bool:
    return bool(db.scalar(select(sa.func.pg_try_advisory_xact_lock(sa.func.hashtextextended(f"subtitle:{owner_id}:{lang}", 0)))))


def _translate(db: Session, user: User | None, title: str, texts: list[str], todo: list[str], lang: str, sure: bool) -> dict:
    size = min(len(todo), SMALL.get(lang, CHUNK))
    while True:
        try:
            return _ask(db, user, title, texts, todo[:size], lang, sure)
        except HTTPException as e:
            if getattr(e, "ai_code", None) != "ai_too_long" or size <= 2:
                raise
            size //= 2


def _ask(db: Session, user: User | None, title: str, texts: list[str], part: list[str], lang: str, sure: bool) -> dict:
    at = texts.index(part[0])
    before = "\n".join(texts[max(0, at - CONTEXT):at])
    end = texts.index(part[-1]) + 1
    after = "\n".join(texts[end:end + CONTEXT])
    body = "\n".join(f"{i}. {t}" for i, t in enumerate(part, 1))
    res, _ = _call(db, user, system=SUBTITLE_SYSTEM, schema=Subtitles, prompt_version=SUBTITLE_PROMPT_VERSION, purpose="subtitle",
                   content=f"Bahasa target: {LANG_NAME[lang]}\nJudul pelajaran: {title}\n{EXACT if sure else ""}<before>\n{before}\n</before>\n<after>\n{after}\n</after>\n<lines>\n{body}\n</lines>")
    got = {x.n: x.text.strip() for x in res.lines}
    if sum(bool(got.get(i)) for i in range(1, len(part) + 1)) < len(part) * 0.8:
        raise _err(502, "ai_bad_response", "Terjemahan subtitle tidak lengkap. Coba lagi.")
    return {t: got.get(i, "") for i, t in enumerate(part, 1)}  # kosong = pemutar menampilkan ucapan aslinya


def get(db: Session, user: User, kind: Literal["video", "script"], owner_id: uuid.UUID, title: str, texts: list[str], lang: str, sure: bool = False) -> SubtitlesOut:
    """sure = teksnya naskah asli yang dibacakan (docs/104), bukan hasil dengar mesin. state making = belum semua kalimat, minta lagi."""
    owner = {f"{kind}_id": owner_id}
    texts = needed(texts, lang)
    done = _find(db, owner, lang)
    if any(t not in done for t in texts):
        # Satu kelas bisa memilih bahasa yang sama bersamaan: hanya satu yang memanggil AI, lainnya bertanya lagi nanti
        if _mine(db, owner_id, lang):
            done = _find(db, owner, lang)
            if todo := [t for t in texts if t not in done]:
                done |= _translate(db, user, title, texts, todo, lang, sure)
                _save(db, owner, lang, {t: done[t] for t in texts if t in done})
    return _out(texts, done, lang, ready=all(t in done for t in texts))


def stored(db: Session, kind: Literal["video", "script"], owner_id: uuid.UUID, texts: list[str], lang: str) -> SubtitlesOut:
    """Untuk tamu (docs/166): hanya terjemahan yang sudah ada, tidak pernah memanggil AI. Kalimat yang belum ada tampil dalam ucapan aslinya."""
    texts, done = needed(texts, lang), _find(db, {f"{kind}_id": owner_id}, lang)
    if texts and not any(done.get(t) for t in texts):
        raise _err(409, "subtitle_not_ready", "Subtitle bahasa ini belum tersedia di materi contoh. Pilih bahasa lain.")
    return _out(texts, done, lang, ready=True)


def _out(texts: list[str], done: dict, lang: str, ready: bool) -> SubtitlesOut:
    return SubtitlesOut(lang=lang, state="ready" if ready else "making", lines=[
        {"source": t, "text": done[t], "tokens": furigana.tokens(done[t]) if lang == "ja" else []} for t in texts if done.get(t)])


def fill(db: Session, kind: Literal["video", "script"], owner_id: uuid.UUID, title: str, texts: list[str], lang: str, sure: bool) -> int | None:
    """Satu permintaan AI dari pelengkap subtitle (docs/152), tanpa siswa yang menunggu. Kalimat yang dulu dilewati AI ikut diminta lagi.
    Isinya jumlah kalimat yang baru terisi, None = tidak ada yang dikerjakan atau sedang dikerjakan permintaan lain."""
    owner, texts = {f"{kind}_id": owner_id}, needed(texts, lang)
    if not _mine(db, owner_id, lang):
        return None
    done = _find(db, owner, lang)
    todo = [t for t in texts if not done.get(t)]
    if not todo:
        return None
    new = _translate(db, None, title, texts, todo, lang, sure)
    done |= new
    _save(db, owner, lang, {t: done[t] for t in texts if t in done})
    return sum(bool(x) for x in new.values())
