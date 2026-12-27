"""Materi contoh yang boleh dibuka siapa saja di Smart Classroom (docs/166): materi pertama setiap level, urutannya sama dengan roadmap kelasnya.

Hanya membaca. Nama dan arti singkat materi lain tetap tampil di roadmap, isinya tidak pernah dikirim ke tamu."""
import time
import uuid
from collections.abc import Iterable

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import User, Vocabulary, VocabSet
from app.models.enums import UserRole
from app.services import curriculum_book, grammar_service
from app.services.grammar_book import BOOKS

# Banyaknya materi terbuka di setiap level (user 2026-12-27 22:03 WIB).
PER_LEVEL = 2
LEVELS = (5, 4, 3, 2, 1)
# Pelajaran yang isinya ada di frontend, urut seperti di kelasnya. Dicocokkan e2e/guest-room.mjs.
LESSONS: dict[str, list[list[str]]] = {
    "reading": [[f"n{level}-{n}" for n in range(1, 6)] for level in LEVELS],
    "choukai": [["store"], ["clinic", "phone"], ["home"], ["office"], ["radio"]],
    "intro": [["bh1", "bh2"]],
}
# Kunci lama pelajaran bh1 dan bh2: pembahasannya bisa masih tercatat di sini (introExplainKeys)
OLD_KEYS = ("lesson:intro-h1",)
TTL = 60
GUEST_ID = uuid.UUID(int=0)
_cache: tuple[float, frozenset[str], frozenset[str]] | None = None


def guest() -> User:
    """Pengunjung tanpa data belajar. Tidak pernah disimpan ke database."""
    return User(id=GUEST_ID, role=UserRole.LEARNER)


def is_guest(user: User) -> bool:
    return user.id == GUEST_ID


def _grammar(db: Session) -> list[str]:
    out: list[str] = []
    slugs = {level: slug for slug, level in BOOKS.items()}
    for level in LEVELS:
        plan = curriculum_book.patterns(curriculum_book.live(db, slugs[level])) if level in slugs else []
        if plan:
            shown = {str(g.id) for g in grammar_service.list_grammar(db, guest())}
            ids = [str(p["grammar_id"]) for p in sorted(plan, key=lambda p: (p["week"], p["n"])) if str(p["grammar_id"]) in shown]
        else:  # modul = kategori menurut kemunculan pertama, tanpa kategori paling akhir (groupByCategory)
            groups: dict[str, list[str]] = {}
            for g in grammar_service.list_grammar(db, guest(), level=level):
                groups.setdefault((g.category or "").strip(), []).append(str(g.id))
            last = groups.pop("", [])
            ids = [i for x in groups.values() for i in x] + last
        out += [f"grammar:{i}" for i in ids[:PER_LEVEL]]
    return out


def _kanji(db: Session) -> list[str]:
    from app.services.kanji_library_service import _ordered

    chars: dict[int, list[str]] = {}
    for k in _ordered(db):
        chars.setdefault(k.jlpt_level, []).append(k.character)
    return [f"kanji:{c}" for level in LEVELS for c in chars.get(level, [])[:PER_LEVEL]]


def _vocab(db: Session) -> list[tuple[str, str]]:
    """(kunci, tulisan katanya)."""
    return [(f"vocab:{i}", term) for level in LEVELS for i, term in db.execute(
        select(Vocabulary.id, Vocabulary.lemma).join(VocabSet, VocabSet.id == Vocabulary.set_id)
        .where(VocabSet.owner_id.is_(None), VocabSet.level == level).order_by(VocabSet.number, Vocabulary.position).limit(PER_LEVEL))]


def _lessons() -> list[str]:
    return [f"lesson:{course}-{i}" for course, levels in LESSONS.items() for ids in levels for i in ids[:PER_LEVEL]] + list(OLD_KEYS)


def _read(db: Session) -> tuple[float, frozenset[str], frozenset[str]]:
    """Diingat sebentar karena pemutar bertanya berkala."""
    global _cache
    now = time.monotonic()
    if _cache is None or now - _cache[0] > TTL:
        words = _vocab(db)
        _cache = (now, frozenset(_grammar(db) + _kanji(db) + [k for k, _ in words] + _lessons()), frozenset("".join(t for _, t in words)))
    return _cache


def keys(db: Session) -> frozenset[str]:
    """Kunci materi terbuka, bentuknya sama dengan target_key pembahasan."""
    return _read(db)[1]


def kanji(db: Session, user: User, char: str) -> None:
    """Kanji penyusun kosakata contoh ikut bisa dibaca di papan 漢字-nya."""
    if not (is_guest(user) and char in _read(db)[2]):
        readable(db, user, [f"kanji:{char}"])


def forget() -> None:
    global _cache
    _cache = None


def readable(db: Session, user: User, wanted: Iterable[str]) -> list[str]:
    """Kunci yang boleh dibaca pengguna ini. Siswa dan akun official: semuanya. Tamu tanpa satu pun materi terbuka: 403."""
    wanted = list(wanted)
    if not is_guest(user):
        return wanted
    free = keys(db)
    if not (ok := [k for k in wanted if k in free]):
        raise locked()
    return ok


def locked() -> HTTPException:
    return HTTPException(403, {"code": "lesson_locked", "message": "Materi ini untuk siswa MANABI. Daftar untuk membukanya."})
