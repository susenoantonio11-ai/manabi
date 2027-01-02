"""Menu "Atur ujianmu" (docs/130): kumpulan soal, susunan menurut format resmi, paket, dan memulai sesinya.

Halaman hanya menampilkan hasil dari sini. Rencana dan sesi memakai hitungan dan seed yang sama, jadi susunan yang terlihat di
halaman sama dengan yang dikerjakan. Peluangnya di question_sampler.py, pengenal jenis soalnya di question_kind.py.
"""
import re
import uuid
from collections import Counter, OrderedDict
from dataclasses import dataclass
from datetime import UTC, datetime
from types import SimpleNamespace

from sqlalchemy import func, not_, select
from sqlalchemy.orm import Session

from app.models import (
    Bookmark, Document, ExamSession, ExamSessionQuestion, LearningMaterial, MediaAsset, MediaFolder, Question, QuestionOption, ReadingPassage, User, UserAnswer,
)
from app.models.enums import Category, ExamKind, ExamStatus, PracticeMode, UserRole
from app.models.question_bank import QuestionBankRecord
from app.schemas.exam_setup import PackageOut, PackagePart, PackagesOut, PrepNumber, SavedPart, SavedSet, SetupIn, SetupKind, SetupPackage, SetupPlan, SetupRow, SetupStarted
from app.services import audit, exam_guard, exam_program, prep_packs
from app.services import learning_material_service as lms
from app.services import mock_blueprint as bp
from app.services import mock_exam_service as mock
from app.services import question_bank_service as qb
from app.services import question_kind as qk
from app.services.grammar_book import not_printed
from app.services.learning_catalog_service import PACK_KEY, question_sources
from app.services.practice_service import SECTION, _err, _gradable, expire_if_needed, question_level
from app.services.question_service import simulation_ready
from app.services.question_sampler import Candidate, allocate, draw, freshness

DONE = 0.8          # paket dianggap sudah dikerjakan bila sebanyak ini soalnya sudah dijawab
WEAK_MIN = 3        # jenis soal baru bisa disebut lemah setelah dijawab sebanyak ini
NO_PACKAGE = uuid.UUID(int=0)
CATEGORY_JA = {c.value: ja for c, ja in bp.CATEGORY_LABEL.items()}
TITLE = {"prep": "Persiapan", "class": "Ujian kelas", "quiz": "Kuis"}
CLASS_TITLE = {"kanji": "Kanji", "vocabulary": "Kosakata", "grammar": "Grammar", "reading": "Reading", "listening": "Choukai", None: "semua kelas"}


@dataclass(frozen=True)
class Item:
    id: uuid.UUID
    category: str
    kind: str           # jenis soal, sama dengan kunci di format ujian
    package: uuid.UUID
    group: object
    order: int
    days: float | None  # hari sejak terakhir dijawab
    last_right: bool | None
    marked: bool


@dataclass(frozen=True)
class Slot:
    """Satu jenis soal di format ujian. `domain` = kelompok yang boleh saling mengisi bila soalnya kurang."""
    row: str
    kind: str
    ja: str
    count: int
    domain: str
    category: str


@dataclass
class Pool:
    items: list[Item]
    packages: dict[uuid.UUID, tuple[str, str | None]]
    simulations: set[uuid.UUID]     # paket simulasi dari ZIP (docs/193)


# ------------------------------------------------------------------ jenis setiap soal

_facts: OrderedDict[tuple, tuple[str, str]] = OrderedDict()    # hasil pengenalan per isi soal, supaya tidak dihitung ulang
_FACTS_MAX = 50_000
_TAG = re.compile(r"</?u>")


def _kinds(db: Session, rows: list, level: int, jft: bool) -> dict[uuid.UUID, str]:
    """{soal: jenisnya}. Isi soal hanya dibaca untuk soal yang belum pernah dikenali atau baru diubah."""
    def key(r):
        return (r.id, r.updated_at, r.passage_at, r.image_asset_id, level, jft)

    new = [r for r in rows if key(r) not in _facts]
    for i in range(0, len(new), 1000):
        part = new[i:i + 1000]
        ids = [r.id for r in part]
        options: dict[uuid.UUID, list[str]] = {}
        for qid, text in db.execute(select(QuestionOption.question_id, QuestionOption.text_ja).where(QuestionOption.question_id.in_(ids))
                                    .order_by(QuestionOption.question_id, QuestionOption.position)):
            options.setdefault(qid, []).append(text)
        texts = {t.id: t for t in db.execute(select(
            Question.id, Question.prompt_ja, Question.stem_ja, Question.target_text,
            func.coalesce(ReadingPassage.passage_text, Question.passage_ja).label("passage"))
            .outerjoin(ReadingPassage, ReadingPassage.id == Question.passage_id).where(Question.id.in_(ids)))}
        for r in part:
            t = texts[r.id]
            passage = _TAG.sub("", t.passage or "")
            p = qk.chances(qk.Facts(r.category.value, r.question_type, t.prompt_ja or "", t.stem_ja or "", passage, t.target_text or "",
                                    tuple(options.get(r.id, ())), r.image_asset_id is not None, level), jft)
            _facts[key(r)] = (max(p, key=lambda k: p[k]), f"{t.prompt_ja or ''} {t.stem_ja or ''}" if r.category == Category.READING else "")
            if r.category == Category.READING:
                _lengths[r.id] = passage
    out = {}
    have = {k for _, _, k, _ in bp.MONDAI[level]}
    asked: dict[object, list[str]] = {}
    for r in rows:
        kind, text = _facts[key(r)]
        _facts.move_to_end(key(r))
        out[r.id] = kind
        if kind == "comprehension":
            asked.setdefault(_group(r), []).append(text)
    if not jft:
        for r in rows:
            if out[r.id] == "comprehension":
                out[r.id] = qk.reading_kind(level, _lengths.get(r.id, ""), " ".join(asked[_group(r)]), have)
    while len(_facts) > _FACTS_MAX:
        old, _ = _facts.popitem(last=False)
        _lengths.pop(old[0], None)
    return out


_lengths: dict[uuid.UUID, str] = {}


def _group(r) -> object:
    """Soal dengan bacaan yang sama. Bacaan yang belum ditautkan dikenali dari isinya."""
    return r.passage_id or (("p", r.passage_md5) if r.passage_md5 and r.category == Category.READING else None)


# ------------------------------------------------------------------ kumpulan soal

def _folders(db: Session, ids: list[uuid.UUID]) -> dict[uuid.UUID, str | None]:
    """{paket: folder}. Folder Question Bank dulu, lalu folder berkasnya di Media Library."""
    paths = qb._paths(qb._folder_rows(db))
    out: dict[uuid.UUID, str | None] = {}
    for rid, mid, fid in db.execute(select(QuestionBankRecord.id, QuestionBankRecord.material_id, QuestionBankRecord.folder_id).where(
            (QuestionBankRecord.id.in_(ids)) | (QuestionBankRecord.material_id.in_(ids)))):
        if fid in paths:
            out[mid or rid] = paths[fid]
    rest = [i for i in ids if i not in out]
    if rest:
        media = {f.id: f for f in db.scalars(select(MediaFolder))}
        for mid, fid in db.execute(select(LearningMaterial.id, func.coalesce(Document.folder_id, MediaAsset.folder_id))
                                   .outerjoin(Document, Document.id == LearningMaterial.document_id)
                                   .outerjoin(MediaAsset, MediaAsset.id == LearningMaterial.media_asset_id)
                                   .where(LearningMaterial.id.in_(rest))):
            out[mid] = lms._folder_path(media, fid)
    return out


def _slots(b: SetupIn) -> list[Slot]:
    """Format resmi untuk pilihan ini. Baris simulasi JLPT = kertasnya, JFT = empat bagian, satu kelas = 問題 di kelas itu."""
    if b.is_jft:
        parts = [p for p in bp.JFT_FORMAT if b.kind == "jft" or b.category is None or b.category in p[2]]
        one = len(parts) == 1
        return [Slot(kind if one else key, kind, ja, n, key, cats[0].value) for key, _, cats, kinds in parts for ja, kind, n in kinds]
    cat = {k: c for c, kinds in qk.JLPT.items() for k in kinds}
    out = []
    for section, ja, kind, n in bp.MONDAI[b.level]:
        c = cat.get(kind, "reading")
        if b.kind == "jlpt":
            out.append(Slot(section, kind, ja, n, f"{section}:{c}", c))
        elif b.category is None:
            out.append(Slot(c, kind, ja, n, c, c))
        elif c == b.category.value:
            out.append(Slot(kind, kind, ja, n, c, c))
    return out


def _row_name(b: SetupIn, s: Slot) -> str:
    if b.is_jft:
        return next((ja for key, ja, *_ in bp.JFT_FORMAT if key == s.row), s.ja)
    if b.kind == "jlpt":
        return next(t for k, t, *_ in bp.TIMED[b.level] if k == s.row)
    return CATEGORY_JA[s.row] if b.category is None else s.ja


def load(db: Session, user: User, b: SetupIn) -> Pool:
    cats = None if b.category is None or b.is_sim else {b.category} | ({Category.KANJI, Category.VOCABULARY} if b.is_jft and b.category in (Category.KANJI, Category.VOCABULARY) else set())
    stmt = (select(Question.id, Question.category, Question.question_type, Question.updated_at, Question.image_asset_id, Question.audio_asset_id,
                   Question.source_document_id, Question.passage_id, Question.question_order, Question.source_page, Question.code,
                   func.md5(func.nullif(Question.passage_ja, "")).label("passage_md5"), ReadingPassage.updated_at.label("passage_at"))
            .outerjoin(ReadingPassage, ReadingPassage.id == Question.passage_id).where(_gradable(user, b.unverified)))
    if cats:
        stmt = stmt.where(Question.category.in_(cats))
    if b.is_sim:
        stmt = stmt.where(not_printed())
        if getattr(user, "role", None) != UserRole.ADMIN:
            stmt = stmt.where(simulation_ready())
    # Pemisah soal JFT dan JLPT sama dengan latihan di Smart Classroom
    jft = exam_program.is_jft(db)
    stmt = stmt.where(jft) if b.is_jft else stmt.where(not_(jft), question_level() == b.level)
    rows = db.execute(stmt.order_by(Question.code)).all()
    # question_sources hanya membaca tiga kolom ini
    sources = question_sources(db, [SimpleNamespace(id=r.id, source_document_id=r.source_document_id, audio_asset_id=r.audio_asset_id) for r in rows])
    found = {pid: title for pid, title in sources.values()}
    folders = _folders(db, list(found)) if found else {}
    kinds = _kinds(db, rows, b.level, b.is_jft)

    now = datetime.now(UTC)
    last: dict[uuid.UUID, tuple[datetime, bool]] = {}
    # Hanya jawaban yang kuncinya sudah pernah terlihat: ujian yang masih berjalan tidak ikut
    for qid, at, right in db.execute(select(UserAnswer.question_id, UserAnswer.answered_at, UserAnswer.is_correct)
                                     .outerjoin(ExamSession, ExamSession.id == UserAnswer.exam_session_id)
                                     .where(UserAnswer.user_id == user.id, (ExamSession.id.is_(None)) | (ExamSession.status != ExamStatus.IN_PROGRESS)
                                            | (ExamSession.mode == PracticeMode.LEARNING))
                                     .order_by(UserAnswer.answered_at)):
        last[qid] = (at, right)
    marked = set(db.scalars(select(Bookmark.question_id).where(Bookmark.user_id == user.id)))
    items = []
    for r in rows:
        at, right = last.get(r.id, (None, None))
        items.append(Item(r.id, r.category.value, kinds[r.id], sources[r.id][0] if r.id in sources else NO_PACKAGE, _group(r),
                          r.question_order or 0, (now - at).total_seconds() / 86400 if at else None, right, r.id in marked))
    used = {i.package for i in items}
    named = {pid: (title, folders.get(pid)) for pid, title in found.items() if pid in used}
    sims = set(db.scalars(select(QuestionBankRecord.id).where(QuestionBankRecord.id.in_(named), QuestionBankRecord.collection_key.startswith(PACK_KEY)))) if named else set()
    return Pool(items, dict(sorted(named.items(), key=lambda x: _place(x[1], x[0]))), sims)


# ------------------------------------------------------------------ paket

def _natural(x: str) -> list:
    return [(0, int(p), "") if p.isdigit() else (1, 0, p.lower()) for p in re.split(r"(\d+)", x) if p]


def _place(named: tuple[str, str | None], pid: uuid.UUID) -> tuple:
    title, folder = named
    return _natural(folder or "\uffff"), _natural(title), str(pid)


def _packages(pool: Pool) -> PackagesOut:
    per: dict[uuid.UUID, list[Item]] = {}
    for i in pool.items:
        per.setdefault(i.package, []).append(i)
    out = []
    for pid, (title, folder) in pool.packages.items():
        mine = per[pid]
        done = [i for i in mine if i.last_right is not None]
        out.append(PackageOut(id=pid, title=title, folder=folder, questions=len(mine), answered=len(done), done=len(done) >= DONE * len(mine),
                              score=round(sum(bool(i.last_right) for i in done) / len(done) * 100) if done else None))
    todo = next((p for p in out if not p.done), None) or min(out, key=lambda p: p.score or 0, default=None)
    return PackagesOut(packages=out, next_id=todo.id if todo else None)


# Pembaca tanpa akun: paket Persiapan hanya berisi soal yang terlihat semua siswa
_EVERYONE = SimpleNamespace(id=uuid.UUID(int=0))


def number(db: Session, jft: bool, level: int, category: Category | None = None) -> None:
    """Beri nomor paket untuk soal yang terlihat semua siswa dan belum punya tempat."""
    shared = load(db, _EVERYONE, SetupIn(kind="prep", exam="jft" if jft else "jlpt", level=level, category=category))
    prep_packs.sync(db, shared.items, shared.packages, shared.simulations, jft, level)


def numbers_of(db: Session, ids: list[uuid.UUID]) -> list[PrepNumber]:
    """Paket Persiapan tempat soal-soal ini, per kelas. Yang belum bernomor diberi nomor dulu (docs/251)."""
    rows = db.execute(select(Question.id, Question.category, exam_program.is_jft(db).label("jft"), question_level().label("level"))
                      .where(Question.id.in_(ids), _gradable(_EVERYONE, False))).all()
    rows = [r for r in rows if r.jft or r.level]
    at = prep_packs.places(db, [r.id for r in rows])
    for jft, level in {(r.jft, 5 if r.jft else r.level) for r in rows if r.id not in at or not prep_packs.fits(at[r.id][0], r.jft, r.level, r.category.value)}:
        number(db, jft, level)
    at = prep_packs.places(db, [r.id for r in rows])
    out = []
    for c in Category:
        mine = [at[r.id][0] for r in rows if r.category == c and r.id in at]
        if mine:
            out.append(PrepNumber(category=c, questions=len(mine), packs=sorted({prep_packs.title_of(p) for p in mine})))
    return out


def _packs(db: Session, user: User, b: SetupIn, pool: Pool) -> list[prep_packs.Pack]:
    """Paket berurutan dengan hasil siswa dan kuncinya: simulasi, atau paket Persiapan per jenis soal (docs/250)."""
    if b.is_sim:
        found = {pid: prep_packs.Pack(pid, prep_packs.simulation_title(t)) for pid, (t, _) in pool.packages.items() if pid in pool.simulations}
        for i in pool.items:
            if i.package in found:
                found[i.package].items.append(i)
        groups = [list(found.values())]
    else:
        def missing(at: dict) -> list[uuid.UUID]:
            return [i.id for i in pool.items if i.id not in at or not prep_packs.fits(at[i.id][0], b.is_jft, b.level, i.category)]

        ids = [i.id for i in pool.items]
        at = prep_packs.places(db, ids)
        new = missing(at)
        if new and db.scalar(select(func.count()).select_from(Question).where(Question.id.in_(new), _gradable(_EVERYONE, False))):
            number(db, b.is_jft, b.level, b.category)
            at = prep_packs.places(db, ids)
        wrong = set(missing(at))
        per: dict[uuid.UUID, tuple] = {}
        for i in pool.items:
            if i.id not in wrong:
                p, pos = at[i.id]
                per.setdefault(p.id, (p, []))[1].append((pos, i))
        by_code: dict[str, list[prep_packs.Pack]] = {}
        for p, mine in sorted(per.values(), key=lambda x: (x[0].code, x[0].number)):
            by_code.setdefault(p.code, []).append(prep_packs.Pack(p.id, prep_packs.title_of(p), [i for _, i in sorted(mine, key=lambda x: x[0])]))
        groups = list(by_code.values())
    for g in groups:
        prep_packs.mark(db, user, b.kind, g)
    return [p for g in groups for p in g]


def packages(db: Session, user: User, b: SetupIn) -> PackagesOut:
    pool = load(db, user, b)
    if b.kind not in ("prep", "jlpt", "jft"):
        return _packages(pool)
    # Persiapan semua kelas tidak punya urutan sendiri, setiap kelas punya paketnya
    packs = [] if b.kind == "prep" and b.category is None else _packs(db, user, b, pool)
    slots, out = _slots(b), []
    for n, p in enumerate(packs):
        rows = Counter(r for _, r in _whole(slots, p.items))
        out.append(PackageOut(
            id=p.id, title=p.title, folder=None, questions=len(p.items), answered=p.answered if p.running else len(p.items) if p.done else 0, done=p.done,
            score=p.score, locked=p.locked, running=p.running is not None, after=packs[n - 1].title if n else None,
            parts=[PackagePart(ja=_row_name(b, s), n=rows[s.row]) for s in {s.row: s for s in reversed(slots)}.values() if rows[s.row]][::-1]))
    nxt = prep_packs.next_of(packs)
    return PackagesOut(packages=out, next_id=nxt.id if nxt else None)


def _whole(slots: list[Slot], items: list[Item]) -> list[tuple[Item, str]]:
    """Satu paket utuh: semua soalnya, berurutan menurut kertas dan 問題, sama untuk semua siswa. Bacaan yang sama tidak terpisah."""
    rank = {s.kind: n for n, s in enumerate(slots)}
    last = {s.category: n for n, s in enumerate(slots)}
    words = {"kanji": "vocabulary", "vocabulary": "kanji"}

    def at(i: Item) -> int | None:
        # Jenis di luar format level ini (mis. 表記 di N1) ikut baris terakhir kelasnya
        return rank.get(i.kind, last.get(i.category, last.get(words.get(i.category, ""))))

    first: dict[object, tuple[int, int]] = {}
    for n, i in enumerate(items):
        if at(i) is not None:
            k = i.group or i.id
            first[k] = min(first.get(k, (at(i), n)), (at(i), n))
    kept = [(n, i) for n, i in enumerate(items) if at(i) is not None]
    kept.sort(key=lambda x: (first[x[1].group or x[1].id], x[0]))
    out = [(i, slots[first[i.group or i.id][0]].row) for _, i in kept]
    rows = {r: n for n, r in enumerate(dict.fromkeys(s.row for s in slots))}
    return sorted(out, key=lambda x: rows[x[1]])


def _choose(db: Session, user: User, b: SetupIn, pool: Pool) -> tuple[prep_packs.Pack | None, list[Item]]:
    """(paket yang dikerjakan utuh, soal yang boleh diundi). Paket yang masih terkunci tidak pernah terbuka lewat jalan lain."""
    packs = _packs(db, user, b, pool)
    by = {p.id: p for p in packs}
    single = b.is_sim or b.category is not None
    if b.source == "pick" and by.keys() & set(b.package_ids):
        chosen = [by[i] for i in dict.fromkeys(b.package_ids) if i in by]
        for p in chosen:
            if p.locked:
                raise _err(409, "pack_locked", f"{p.title} masih terkunci. Selesaikan paket sebelumnya dulu.")
        return (chosen[0], []) if len(chosen) == 1 else (None, [i for p in chosen for i in p.items])
    if b.source == "pick" and b.is_sim:
        return None, [i for i in pool.items if i.package in set(b.package_ids)]
    if packs and single and (b.source == "next" or (b.source == "pick" and not b.is_sim)):
        return prep_packs.next_of(packs), []
    # Campuran acak: paket yang sudah selesai, dan soal yang bukan bagian paket mana pun
    inside = {i.id for p in packs for i in p.items}
    done = {i.id for p in packs if p.done for i in p.items}
    free = pool.items if user.role == UserRole.ADMIN else [i for i in pool.items if i.id in done or i.id not in inside]
    if not free and packs and single:
        return prep_packs.next_of(packs), []    # belum ada yang selesai: paket pertamanya
    return None, free


# ------------------------------------------------------------------ susunan

def _weak(items: list[Item]) -> set[str]:
    """Jenis soal yang lebih sering salah daripada rata-rata siswa sendiri (rata-rata posterior Beta(1, 1))."""
    seen: Counter = Counter(i.kind for i in items if i.last_right is not None)
    wrong: Counter = Counter(i.kind for i in items if i.last_right is False)
    n = sum(seen.values())
    average = (sum(wrong.values()) + 1) / (n + 2)
    return {k for k, x in seen.items() if x >= WEAK_MIN and (wrong[k] + 1) / (x + 2) > average}


def _fits(i: Item, focus: list[str], weak: set[str]) -> bool:
    return (("weak" in focus and i.kind in weak) or ("wrong" in focus and i.last_right is False) or ("new" in focus and i.last_right is None)
            or ("marked" in focus and i.marked))


@dataclass
class Built:
    plan: SetupPlan
    picked: list[tuple[uuid.UUID, str, str]]        # (soal, kunci baris, kelas) sesuai urutan
    names: dict[str, str]                           # {soal: nama 問題}
    pack: prep_packs.Pack | None = None             # paket yang dikerjakan utuh


def build(db: Session, user: User, b: SetupIn) -> Built:
    pool = load(db, user, b)
    slots = _slots(b)
    items = pool.items
    if b.kind in ("prep", "jlpt", "jft"):
        pack, items = _choose(db, user, b, pool)
        if pack is not None:
            return _build_pack(b, pool, slots, pack)
    elif b.source == "next":
        nxt = _packages(pool).next_id
        items = [i for i in items if i.package == nxt] if nxt else []
    elif b.source == "pick":
        chosen = set(b.package_ids)
        items = [i for i in items if i.package in chosen]
    weak = _weak(pool.items) if "weak" in b.focus else set()
    off = set(b.off)
    on = [s for s in slots if s.row not in off]

    by_kind: Counter = Counter(i.kind for i in items)
    stock = {s.kind: by_kind[s.kind] for s in slots}
    # Jenis yang tidak ada di format level ini (mis. 表記 di N1) hanya mengisi kekurangan di kelasnya
    extra: dict[str, list[str]] = {}
    known = {s.kind for s in slots}
    for i in items:
        if i.kind not in known:
            for d in {s.domain for s in on if s.category == i.category}:
                if i.kind not in extra.setdefault(d, []):
                    extra[d].append(i.kind)

    weights = [s.count for s in slots]
    scale = bp.SCALES[b.scale] if b.is_sim else 1
    if b.is_sim:
        # Jumlah per kertas atau per bagian tetap mengikuti format ujian
        rows = list(dict.fromkeys(s.row for s in slots))
        want = [0] * len(slots)
        for row in rows:
            at = [n for n, s in enumerate(slots) if s.row == row]
            for n, x in zip(at, allocate(max(1, round(sum(weights[n] for n in at) * scale)), [weights[n] for n in at], [10**6] * len(at)), strict=True):
                want[n] = x
    else:
        want = allocate(b.count, [0 if s.row in off else s.count for s in slots], [0 if s.row in off else 10**6 for s in slots])

    quota: dict[str, int] = {}
    filler: dict[str, dict[str, int]] = {}
    domains = list(dict.fromkeys(s.domain for s in on))
    room = {d: sum(want[n] for n, s in enumerate(slots) if s.domain == d and s.row not in off) for d in domains}
    caps = {d: sum(stock[s.kind] for s in on if s.domain == d) + sum(by_kind[k] for k in extra.get(d, [])) for d in domains}
    if not b.is_sim:
        for d, n in zip(domains, allocate(b.count, [room[d] for d in domains], [caps[d] for d in domains]), strict=True):
            room[d] = n
    for d in domains:
        mine = [s for s in on if s.domain == d]
        more = extra.get(d, [])
        got = allocate(room[d], [*(s.count for s in mine), *(0 for _ in more)], [*(stock[s.kind] for s in mine), *(by_kind[k] for k in more)])
        for s, n in zip(mine, got, strict=False):
            quota[s.kind] = n
        filler[d] = {k: n for k, n in zip(more, got[len(mine):], strict=True) if n}

    matched = sum(_fits(i, b.focus, weak) for i in items if i.kind in quota) if b.focus else None
    cands: dict[str, list[Candidate]] = {}
    by_id = {}
    for i in items:
        by_id[i.id] = i
        cands.setdefault(i.kind, []).append(Candidate(i.id, i.kind, i.package if i.package != NO_PACKAGE else ("q", i.id), freshness(i.days), i.group,
                                                      i.order, 0 if not b.focus or _fits(i, b.focus, weak) else 1))
    order: dict[str, int] = {}
    row_of: dict[str, str] = {}
    for d in domains:
        for s in [s for s in on if s.domain == d]:
            order[s.kind], row_of[s.kind] = quota[s.kind], s.row
        for k, n in filler[d].items():
            order[k], row_of[k] = n, next(s.row for s in reversed(on) if s.domain == d)
    drawn = draw([c for k in order for c in cands.get(k, [])], order, b.seed)
    # Urutan kertas dan 問題 sama dengan ujian
    rank = {k: n for n, k in enumerate(order)}
    rows_at = {r: n for n, r in enumerate(dict.fromkeys(s.row for s in slots))}
    drawn.sort(key=lambda c: (rows_at[row_of[c.stratum]], rank[c.stratum]))
    got_kind = Counter(c.stratum for c in drawn)
    picked = [(c.id, row_of[c.stratum], by_id[c.id].category) for c in drawn]
    ja_of = {s.kind: s.ja for s in slots}
    names = {str(c.id): ja_of.get(c.stratum, "その他") for c in drawn}
    got_row = Counter(r for _, r, _ in picked)

    rows_out = []
    for row in rows_at:
        mine = [(n, s) for n, s in enumerate(slots) if s.row == row]
        is_on = row not in off
        rows_out.append(SetupRow(
            key=row, ja=_row_name(b, mine[0][1]), on=is_on, listening=mine[0][1].category == "listening", want=sum(want[n] for n, _ in mine) if is_on or b.is_sim else mine[0][1].count,
            got=got_row[row], minutes=0, kinds=[SetupKind(key=s.kind, ja=s.ja, want=want[n], got=got_kind[s.kind] if is_on else 0) for n, s in mine]))
    total = len(picked)
    limit, pace = _minutes(b, rows_out, total)
    per = Counter(by_id[q].package for q, _, _ in picked)
    used = [SetupPackage(id=p, title=pool.packages[p][0], count=n) for p, n in per.most_common() if p in pool.packages]
    return Built(SetupPlan(rows=rows_out, want=sum(r.want for r in rows_out if r.on), total=total, minutes=limit, pace_minutes=pace, pool=len(items),
                           packages_total=len(pool.packages), packages=used, matched=matched), picked, names)


def _build_pack(b: SetupIn, pool: Pool, slots: list[Slot], pack: prep_packs.Pack) -> Built:
    """Satu paket dikerjakan utuh. Banyaknya soal, bagian, dan soal yang diambil hanya berlaku di campuran acak (docs/250)."""
    whole = _whole(slots, pack.items)
    picked = [(i.id, row, i.category) for i, row in whole]
    got, kinds = Counter(row for _, row in whole), Counter(i.kind for i, _ in whole)
    ja_of = {s.kind: s.ja for s in slots}
    rows = []
    for row in dict.fromkeys(s.row for s in slots):
        mine = [s for s in slots if s.row == row]
        if got[row] or b.is_sim:
            rows.append(SetupRow(key=row, ja=_row_name(b, mine[0]), on=True, listening=mine[0].category == "listening", want=got[row], got=got[row], minutes=0,
                                 kinds=[SetupKind(key=s.kind, ja=s.ja, want=kinds[s.kind], got=kinds[s.kind]) for s in mine]))
    limit, pace = _minutes(b, rows, len(picked))
    used = [SetupPackage(id=pack.id, title=pack.title, count=len(picked))]
    return Built(SetupPlan(rows=rows, want=len(picked), total=len(picked), minutes=limit, pace_minutes=pace, pool=len(picked), packages_total=len(pool.packages),
                           packages=used, matched=None, pack=used[0], running=pack.answered if pack.running else None),
                 picked, {str(i.id): ja_of.get(i.kind, "その他") for i, _ in whole}, pack)


def _minutes(b: SetupIn, rows: list[SetupRow], total: int) -> tuple[int | None, int]:
    """(batas waktu, perkiraan lamanya). Simulasi JLPT mengisi menit setiap kertas."""
    if not total:
        return None, 0
    if b.kind == "jlpt":
        live = [r for r in rows if r.got]
        official = {k: m for k, _, _, m in bp.TIMED[b.level]}
        for r in live:
            r.minutes = bp.section_minutes(b.level, r.key, r.got)
        if b.minutes:
            for r, m in zip(live, allocate(max(b.minutes, len(live)), [official[r.key] for r in live], [10**6] * len(live)), strict=True):
                r.minutes = max(1, m)
        n = sum(r.minutes for r in live)
        return n, n
    pace = {"jft": bp.JFT_MINUTES / 50, "class": 0.75 if total <= 40 else 1, "quiz": 0.5, "prep": 1}[b.kind]
    usual = max(3 if b.kind in ("jft", "class") else 1, round(total * pace))
    if b.minutes:
        return b.minutes, b.minutes
    return (None if b.no_limit or b.kind in ("quiz", "prep") else usual), usual


def plan(db: Session, user: User, b: SetupIn) -> SetupPlan:
    return build(db, user, b).plan


# ------------------------------------------------------------------ mulai

def start(db: Session, user: User, b: SetupIn) -> SetupStarted:
    built = build(db, user, b)
    p, pack = built.plan, built.pack
    if pack and pack.running and pack.answered:
        # Paket yang sedang dikerjakan dilanjutkan, tidak dimulai dari awal
        old = db.get(ExamSession, pack.running)
        if not expire_if_needed(db, user, old):
            return SetupStarted(id=old.id, room=_room(old))
    if not built.picked:
        raise _err(422, "no_questions", "Belum ada soal untuk pilihan ini. Coba level, kelas, atau paket lain."
                   if b.kind != "prep" or b.category else "Semua kelas mengambil soal dari paket yang sudah selesai. Selesaikan dulu satu paket di salah satu kelas.")
    if b.kind == "jlpt" and p.total < mock.MIN_MOCK:
        raise _err(422, "not_enough_questions", f"Simulasi butuh minimal {mock.MIN_MOCK} soal. Saat ini tersedia {p.total}.")
    live = [r for r in p.rows if r.got]
    rules = {"kind": b.kind, "reveal": b.reveal, "aids": sorted(set(b.aids)), "audio": b.audio, "source": "pick" if pack and b.source == "auto" else b.source, "seed": b.seed, "focus": b.focus,
             "packages": [str(x.id) for x in p.packages], "set": None, "setup": b.model_dump(mode="json"), "parts": [{"key": r.key, "ja": r.ja, "n": r.got} for r in live], "opened": [],
             "guard": exam_guard.settle(user, b), **({"pack": {"id": str(pack.id), "title": pack.title}} if pack else {})}
    common = {"rules": rules, "audio_replay": b.audio, "requested": p.want, "ai_analysis": b.ai_analysis}
    study = b.kind == "prep" and b.reveal == "each" and p.minutes is None
    if b.kind == "jlpt":
        s = ExamSession(kind=ExamKind.MOCK_FULL if len(live) == len(p.rows) else ExamKind.MOCK_LANGUAGE, mode=PracticeMode.MOCK,
                        time_limit_seconds=sum(r.minutes for r in live) * 60, config={
                            **common, "version": mock.VERSION, "blueprint_version": bp.BLUEPRINT_VERSION, "level": b.level, "title": f"Mock N{b.level}",
                            "source": "bank", "scale": b.scale, "time_mode": "custom" if b.minutes else "official", "custom_minutes": b.minutes,
                            "categories": sorted({c for _, _, c in built.picked}), "include_unverified_keys": b.unverified,
                            "timer": {"current": 0, "last_tick": None, "sections": [
                                {"key": r.key, "title": r.ja, "categories": [c.value for c in next(t[2] for t in bp.TIMED[b.level] if t[0] == r.key)],
                                 "limit_s": r.minutes * 60, "used_s": 0.0, "status": "pending" if n else "active"} for n, r in enumerate(live)]}})
    else:
        jft = b.is_jft
        name = "JFT Simulation" if b.kind == "jft" else f"{TITLE[b.kind]} {CLASS_TITLE[b.category.value if b.category else None]} {'JFT' if jft else f'N{b.level}'}"
        name += f" · {pack.title}" if pack and b.kind == "prep" else ""
        s = ExamSession(kind=ExamKind.PRACTICE, mode=PracticeMode.LEARNING if study else PracticeMode.RANDOM if b.kind == "quiz" else PracticeMode.EXAM,
                        time_limit_seconds=p.minutes * 60 if p.minutes else None, config={
                            **common, "title": name, "source": "jft" if b.kind == "jft" else None, "level": None if jft else b.level,
                            "filters": {"categories": [b.category.value] if b.category else [], "level": None if jft else b.level,
                                        "include_unverified_keys": b.unverified},
                            # Ruang Belajar mengelompokkan nomornya per 問題 dan pulang ke halaman Persiapan (docs/129)
                            **({"prep": {"exam": "jft" if jft else "jlpt", "level": b.level, "mondai": built.names}} if study else {})})
    s.user_id, s.status, s.total_questions = user.id, ExamStatus.IN_PROGRESS, p.total
    db.add(s)
    db.flush()
    s.config = {**s.config, "rules": {**rules, "set": str(s.id)}}
    for pos, (qid, row, cat) in enumerate(built.picked, 1):
        db.add(ExamSessionQuestion(session_id=s.id, question_id=qid, position=pos, section=row if b.kind == "jlpt" else SECTION[Category(cat)]))
    db.flush()
    audit.record(db, "practice.started", user.id, "exam_session", str(s.id), meta={"mode": s.mode.value, "n": p.total, "setup": b.kind})
    return SetupStarted(id=s.id, room=_room(s))


# ------------------------------------------------------------------ riwayat soal otomatis

HISTORY = 60


def _room(s: ExamSession) -> str:
    return "mock" if s.mode == PracticeMode.MOCK else "study" if s.mode == PracticeMode.LEARNING else "exam"


def _sets(user: User):
    """Setiap soal otomatis tersimpan bersama sesinya: `set` = sesi pertama, sesi ulangan memakai `set` yang sama."""
    rules = ExamSession.config["rules"]
    return select(ExamSession).where(ExamSession.user_id == user.id, rules["set"].astext.is_not(None), rules["source"].astext == "auto", rules["pack"]["id"].astext.is_(None))


def history(db: Session, user: User) -> list[SavedSet]:
    rows = list(db.scalars(_sets(user).order_by(ExamSession.started_at.desc()).limit(HISTORY * 5)))
    groups: OrderedDict[str, list[ExamSession]] = OrderedDict()
    for s in rows:
        groups.setdefault(s.config["rules"]["set"], []).append(s)
    keep = list(groups.items())[:HISTORY]
    latest = {k: next((s for s in g if s.status == ExamStatus.IN_PROGRESS), g[0]) for k, g in keep}
    answered = dict(db.execute(select(UserAnswer.exam_session_id, func.count()).where(UserAnswer.exam_session_id.in_([s.id for s in latest.values()]))
                               .group_by(UserAnswer.exam_session_id)).all()) if latest else {}
    out = []
    for k, g in keep:
        s, first, rules = latest[k], g[-1], latest[k].config["rules"]
        scored = [x for x in g if x.status in (ExamStatus.SUBMITTED, ExamStatus.EXPIRED) and x.correct_count is not None and x.total_questions]
        out.append(SavedSet(
            id=uuid.UUID(k), setup=SetupIn(**rules["setup"]), created_at=first.started_at, total=s.total_questions, packages=len(rules["packages"]),
            parts=[SavedPart(ja=x["ja"], n=x["n"]) for x in rules["parts"]], session_id=s.id, room=_room(s), in_progress=s.status == ExamStatus.IN_PROGRESS,
            answered=answered.get(s.id, 0), attempts=len(scored), score=round(scored[0].correct_count / scored[0].total_questions * 100) if scored else None))
    return out


def resume(db: Session, user: User, set_id: uuid.UUID) -> SetupStarted:
    """Lanjutkan soal yang sudah dibuat. Yang belum selesai dibuka lagi, yang sudah selesai dikerjakan ulang dengan soal yang sama persis."""
    rows = list(db.scalars(_sets(user).where(ExamSession.config["rules"]["set"].astext == str(set_id)).order_by(ExamSession.started_at.desc())))
    if not rows:
        raise _err(404, "not_found", "Soal otomatis ini tidak ditemukan")
    old = next((s for s in rows if s.status == ExamStatus.IN_PROGRESS), None)
    if old is not None:
        return SetupStarted(id=old.id, room=_room(old))
    old = rows[0]
    config = {k: v for k, v in old.config.items() if k not in ("study", "analysis")}
    config["rules"] = {**config["rules"], "opened": []}
    if "timer" in config:
        config["timer"] = {"current": 0, "last_tick": None, "sections": [
            {**x, "used_s": 0.0, "status": "pending" if n else "active"} for n, x in enumerate(config["timer"]["sections"])]}
    s = ExamSession(user_id=user.id, kind=old.kind, mode=old.mode, status=ExamStatus.IN_PROGRESS, config=config,
                    time_limit_seconds=old.time_limit_seconds, total_questions=old.total_questions)
    db.add(s)
    db.flush()
    for q in db.scalars(select(ExamSessionQuestion).where(ExamSessionQuestion.session_id == old.id)):
        db.add(ExamSessionQuestion(session_id=s.id, question_id=q.question_id, position=q.position, section=q.section))
    db.flush()
    audit.record(db, "practice.started", user.id, "exam_session", str(s.id), meta={"mode": s.mode.value, "n": s.total_questions, "repeat": True})
    return SetupStarted(id=s.id, room=_room(s))
