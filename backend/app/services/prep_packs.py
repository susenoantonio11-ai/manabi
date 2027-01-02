"""Paket Persiapan per jenis soal dan kunci berurutan (docs/250, user 2027-01-02).

Setiap soal yang terlihat semua siswa mendapat satu tempat tetap di paket jenisnya, mis. BP.000001. Nomor tidak pernah berubah karena
soal lain terbit: soal baru mendapat nomor kosong berikutnya. Bagian paket simulasi menjadi paket jenisnya masing-masing.
Paket berikutnya, di Persiapan dan di Simulasi, baru terbuka setelah paket sebelumnya selesai.
"""
import re
import uuid
from collections.abc import Hashable, Iterable, Sequence
from dataclasses import dataclass, field

from sqlalchemy import and_, case, delete, distinct, func, or_, select
from sqlalchemy.orm import Session

from app.models import ExamSession, ExamSessionQuestion, PrepPack, PrepPackQuestion, User, UserAnswer
from app.models.enums import ExamStatus, PracticeMode, UserRole

SIZE = 20           # kumpulan soal yang besar (mis. satu minggu di buku) dipecah menjadi sekitar sebanyak ini
SMALL = 15          # kumpulan yang lebih kecil digabung dulu, supaya tidak ada paket berisi satu atau dua soal
# Urutan nomor untuk soal yang belum punya paket. False = soal yang sudah ada dulu, bagian simulasi sesudahnya.
# Diganti setelah ada paket: jalankan `python -m scripts.renumber_prep_packs` (isi paket dan hasil siswa tidak berubah).
SIMULATION_FIRST = False
CODE = {"kanji": "KJ", "vocabulary": "KK", "grammar": "BP", "reading": "DK", "listening": "CK"}


def scope(jft: bool, level: int) -> tuple[str, int]:
    return ("jft", 0) if jft else ("jlpt", level)


def code_of(jft: bool, category: str) -> str:
    """JFT tidak punya bagian kanji sendiri: kanji ikut 文字と語彙."""
    return "KK" if jft and category == "kanji" else CODE[category]


def title_of(p: PrepPack) -> str:
    return f"{p.code}.{p.number:06d}"


def simulation_title(title: str) -> str:
    """JLPT.N3.Simulasi.0001 menjadi Simulasi 0001. Nama lain dibiarkan."""
    m = re.search(r"Simulasi[._ -]*(\d+)$", title)
    return f"Simulasi {m[1]}" if m else title


# ------------------------------------------------------------------ tempat setiap soal

def places(db: Session, ids: Sequence[uuid.UUID]) -> dict[uuid.UUID, tuple[PrepPack, int]]:
    """{soal: (paketnya, urutannya)}."""
    packs: dict[uuid.UUID, PrepPack] = {}
    out = {}
    for i in range(0, len(ids), 5000):
        for qid, pid, pos in db.execute(select(PrepPackQuestion.question_id, PrepPackQuestion.pack_id, PrepPackQuestion.position)
                                        .where(PrepPackQuestion.question_id.in_(ids[i:i + 5000]))):
            out[qid] = (pid, pos)
    if out:
        packs = {p.id: p for p in db.scalars(select(PrepPack).where(PrepPack.id.in_({p for p, _ in out.values()})))}
    return {q: (packs[p], pos) for q, (p, pos) in out.items()}


def fits(p: PrepPack, jft: bool, level: int, category: str) -> bool:
    return (p.exam, p.level) == scope(jft, level) and p.code == code_of(jft, category)


def _units(items: Iterable) -> list[list]:
    """Soal dari bacaan yang sama selalu satu paket."""
    groups: dict[Hashable, list] = {}
    for i in items:
        groups.setdefault(i.group or i.id, []).append(i)
    return [sorted(g, key=lambda i: i.order) for g in groups.values()]


def split(items: Iterable, size: int = SIZE) -> list[list]:
    """Pecah satu kumpulan menjadi paket yang hampir sama besar. Setiap jenis soal dibagi rata, urutan aslinya tetap."""
    units = _units(items)
    n = sum(map(len, units))
    k = max(1, round(n / size))
    out: list[list] = [[] for _ in range(k)]
    kinds: dict[str, list[list]] = {}
    for u in units:
        kinds.setdefault(u[0].kind, []).append(u)
    for mine in kinds.values():
        total, seen = sum(map(len, mine)), 0
        for u in mine:
            out[min(k - 1, (seen + len(u) // 2) * k // total)].extend(u)
            seen += len(u)
    return [x for x in out if x]


def sync(db: Session, items: list, packages: dict, simulations: set[uuid.UUID], jft: bool, level: int) -> None:
    """Beri tempat untuk soal yang belum punya. `items` = soal yang terlihat semua siswa, `packages` = {asal: (judul, folder)} berurutan."""
    exam, lv = scope(jft, level)
    db.execute(select(func.pg_advisory_xact_lock(func.hashtext(f"prep-packs:{exam}:{lv}"))))
    at = places(db, [i.id for i in items])
    todo = [i for i in items if i.id not in at or not fits(at[i.id][0], jft, level, i.category)]
    if not todo:
        return
    moved = [i.id for i in todo if i.id in at]
    if moved:
        db.execute(delete(PrepPackQuestion).where(PrepPackQuestion.question_id.in_(moved)))
        # Paket yang jadi kosong dan belum dibuka siapa pun dihapus, supaya nomornya bisa dipakai lagi
        for pid in {at[q][0].id for q in moved}:
            if not db.scalar(select(func.count()).where(PrepPackQuestion.pack_id == pid)) and not _used(db, pid):
                db.execute(delete(PrepPack).where(PrepPack.id == pid))
    rank = {p: n for n, p in enumerate(packages)}
    for code in dict.fromkeys(CODE.values()):
        mine = [i for i in todo if code_of(jft, i.category) == code]
        if mine:
            _place(db, mine, rank, simulations, exam, lv, code)
    db.flush()


def _place(db: Session, mine: list, rank: dict, simulations: set[uuid.UUID], exam: str, level: int, code: str) -> None:
    have = list(db.scalars(select(PrepPack).where(PrepPack.exam == exam, PrepPack.level == level, PrepPack.code == code).order_by(PrepPack.number)))
    size = dict(db.execute(select(PrepPackQuestion.pack_id, func.count()).where(PrepPackQuestion.pack_id.in_([p.id for p in have]))
                           .group_by(PrepPackQuestion.pack_id)).all()) if have else {}
    last = have[-1].number if have else 0

    def put(items: list, source: uuid.UUID | None, pack: PrepPack | None = None) -> None:
        nonlocal last
        if pack is None:
            last += 1
            pack = PrepPack(exam=exam, level=level, code=code, number=last, source_id=source)
            db.add(pack)
            db.flush()
        start = (db.scalar(select(func.max(PrepPackQuestion.position)).where(PrepPackQuestion.pack_id == pack.id)) or 0) + 1
        db.add_all(PrepPackQuestion(question_id=i.id, pack_id=pack.id, position=start + n) for n, i in enumerate(items))

    by: dict[uuid.UUID, list] = {}
    for i in mine:
        by.setdefault(i.package, []).append(i)
    order = sorted(by, key=lambda p: ((p in simulations) != SIMULATION_FIRST, rank.get(p, len(rank))))
    wait: list = []

    def flush() -> None:
        nonlocal wait
        if wait:
            # Soal yang terbit satu per satu mengisi paket terakhir yang masih kecil dan belum dibuka siapa pun
            end = have[-1] if have and have[-1].number == last else None
            room = end is not None and end.source_id is None and size.get(end.id, 0) < SMALL and not _used(db, end.id)
            put(wait, None, end if room else None)
            wait = []

    for src in order:
        items = by[src]
        if src in simulations:
            flush()
            put([i for u in _units(items) for i in u], src, next((p for p in have if p.source_id == src), None))
        elif len(items) < SMALL:
            wait += [i for u in _units(items) for i in u]
            if len(wait) >= SMALL:
                flush()
        else:
            flush()
            for part in split(items):
                put(part, None)
    flush()


def _used(db: Session, pack_id: uuid.UUID) -> bool:
    return db.scalar(select(ExamSession.id).where(ExamSession.config["rules"]["pack"]["id"].astext == str(pack_id)).limit(1)) is not None


def renumber(db: Session) -> int:
    """Susun ulang nomor menurut SIMULATION_FIRST. Hanya nomornya yang berubah."""
    groups: dict[tuple, list[PrepPack]] = {}
    for p in db.scalars(select(PrepPack).order_by(PrepPack.number)):
        groups.setdefault((p.exam, p.level, p.code), []).append(p)
    changed = 0
    for packs in groups.values():
        want = sorted(packs, key=lambda p: ((p.source_id is not None) != SIMULATION_FIRST, p.number))
        numbers = {p.id: n for n, p in enumerate(want, 1)}
        changed += sum(p.number != numbers[p.id] for p in packs)
        for sign in (-1, 1):        # lewat nomor sementara, supaya tidak pernah ada dua nomor yang sama
            for p in packs:
                p.number = sign * numbers[p.id]
            db.flush()
    return changed


# ------------------------------------------------------------------ hasil siswa dan kunci

@dataclass
class Pack:
    """Satu paket di daftar: paket Persiapan, atau satu simulasi."""
    id: uuid.UUID
    title: str
    items: list = field(default_factory=list)
    done: bool = False
    score: int | None = None
    running: uuid.UUID | None = None    # sesi yang belum selesai
    answered: int = 0                   # jawaban di sesi itu
    started: bool = False
    locked: bool = False


def mark(db: Session, user: User, kind: str, packs: list[Pack]) -> None:
    """Isi hasil siswa, lalu kunci semua paket sesudah paket pertama yang belum selesai.

    Selesai = satu sesi paket itu yang semua soalnya dijawab dan dikumpulkan, atau waktunya habis. Tidak ada nilai minimal.
    Paket yang pernah dibuka tetap terbuka. Akun official tidak dikunci."""
    if not packs:
        return
    by = {str(p.id): p for p in packs}
    rules = ExamSession.config["rules"]
    own = rules["pack"]["id"].astext
    # Simulasi utuh yang dikerjakan sebelum ada kunci hanya mencatat nama paketnya
    before = and_(rules["kind"].astext == kind, rules["source"].astext.in_(("next", "pick")), rules["setup"]["scale"].astext == "full",
                  func.jsonb_array_length(rules["packages"]) == 1, func.jsonb_array_length(rules["setup"]["off"]) == 0, rules["packages"][0].astext.in_(by))
    mine = [ExamSession.user_id == user.id, rules.is_not(None)]
    rows = db.execute(select(ExamSession.id, ExamSession.status, ExamSession.mode, func.coalesce(own, rules["packages"][0].astext).label("pack"))
                      .where(*mine, or_(own.in_(by), before) if kind != "prep" else own.in_(by)).order_by(ExamSession.started_at)).all()
    ids = [r.id for r in rows]
    total = dict(db.execute(select(ExamSessionQuestion.session_id, func.count()).where(ExamSessionQuestion.session_id.in_(ids))
                            .group_by(ExamSessionQuestion.session_id)).all()) if ids else {}
    said = {s: (n, right) for s, n, right in db.execute(
        select(UserAnswer.exam_session_id, func.count(distinct(UserAnswer.question_id)), func.sum(case((UserAnswer.is_correct.is_(True), 1), else_=0)))
        .where(UserAnswer.exam_session_id.in_(ids)).group_by(UserAnswer.exam_session_id))} if ids else {}
    for r in rows:
        p = by[r.pack]
        n, right = said.get(r.id, (0, 0))
        size = total.get(r.id, 0)
        full = size > 0 and n >= size
        p.started = True
        if r.status == ExamStatus.EXPIRED or (full and (r.status != ExamStatus.IN_PROGRESS or r.mode == PracticeMode.LEARNING)):
            p.done = True
            p.score = round(right / size * 100) if size else None
            p.running = None
        elif r.status == ExamStatus.IN_PROGRESS:
            p.running, p.answered = r.id, n
    if user.role == UserRole.ADMIN:
        return
    for prev, p in zip(packs, packs[1:], strict=False):
        p.locked = not prev.done and not p.started


def next_of(packs: list[Pack]) -> Pack | None:
    """Paket pertama yang belum selesai. Semua selesai = yang nilainya paling rendah."""
    return next((p for p in packs if not p.done), None) or min(packs, key=lambda p: p.score or 0, default=None)
