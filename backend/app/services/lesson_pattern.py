"""Pola kalimat baru dari Add Material (docs/70): guru mengetik pola yang belum ada di Grammar Library, AI atau guru mengisi
materinya, lalu pola itu langsung bisa dipakai untuk naskah AI dan video HeyGen.

Pola yang ditulis di sini milik MANABI (owner_id NULL), jadi terlihat semua siswa di Grammar Learning levelnya. Program JFT
menandainya in_jft supaya tampil juga di kelas Grammar JFT. Pola bawaan (seed) tetap tidak bisa diubah dari sini."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ExplainerVideo, GrammarPattern, GrammarUserState, LessonExplainer, User
from app.models.enums import ContentOrigin, GrammarLevelSource, VerificationStatus
from app.schemas.explainer import JftShareIn, PatternChoice, PatternIn, PatternOut, PatternSuggestIn
from app.schemas.grammar import AssistIn, AssistOut, GrammarDraft
from app.services import audit, grammar_book, grammar_catalog
from app.services import grammar_service as gs
from app.services.explainer_service import _err


def _out(db: Session, user: User, g: GrammarPattern, created: bool) -> PatternOut:
    return PatternOut(key=f"grammar:{g.id}", item=gs.item_out(g, db.get(GrammarUserState, (user.id, g.id)), user), created=created)


def suggest(db: Session, user: User, body: PatternSuggestIn) -> AssistOut:
    from app.services.ai_service import ensure_ai
    ensure_ai(db, user)
    want = f"Level target: N{body.jlpt_level}. Contoh kalimat memakai kosakata dan kanji yang wajar di level itu dan WAJIB memakai pola ini."
    return gs.assist(db, user, AssistIn(pattern=body.pattern, request=f"{want}\n{body.request.strip()}".strip()[:1200]))


def _shared(db: Session, pattern: str) -> GrammarPattern | None:
    """Pola yang sudah terlihat semua siswa. Pola pribadi milik satu akun tidak menghalangi."""
    return db.scalar(select(GrammarPattern).where(GrammarPattern.owner_id.is_(None), GrammarPattern.normalized == gs.normalize(pattern)))


def choices(db: Session, user: User, program: str, level: int, keep: uuid.UUID | None = None) -> list[PatternChoice]:
    """Pola di kelas Grammar level ini (docs/147), urutannya sama dengan GET /grammar yang dibaca kelas, lalu nama di katalog yang
    belum ada di kelas itu. Level yang punya buku tata bahasa hanya berisi pola bukunya dan pola yang sudah punya video. Pola yang sudah ada dipakai (juga bila guru menaruhnya di level lain), jadi tidak ada pola ganda.
    Kelas JFT punya susunannya sendiri: katalog levelnya, didahului pola JFT di luar katalog."""
    items = gs.list_grammar(db, user)
    jft = program == "jft"
    by_norm = {gs.normalize(g.pattern): g for g in sorted(items, key=lambda g: g.owned, reverse=True)}
    book = grammar_book.grammar_ids(db, level) if not jft else set()  # pola buku tata bahasa yang levelnya lain (docs/144)
    if book:
        stay = grammar_book.with_video(db) | {keep}
        return [PatternChoice(pattern=g.pattern, row="", item=g, in_class=True) for g in items if g.id in book or (g.jlpt_level == level and g.id in stay)]
    in_class = [] if jft else [g for g in items if g.jlpt_level == level]
    taught = {g.id for g in in_class}
    listed, used = [], set()
    for e in grammar_catalog.entries():
        if e.level != level:
            continue
        item = next((by_norm[k] for k in e.keys if k in by_norm), None)
        if item is not None:
            used.add(item.id)
            if item.id in taught:
                continue
        # Pola yang belum dipakai JFT tetap tampil dengan nama yang sudah ada, dan ditandai JFT saat guru memakainya
        ready = item if item is not None and (item.in_jft or not jft) else None
        listed.append(PatternChoice(pattern=item.pattern if item else e.pattern, row=e.row, item=ready))
    extra = [g for g in items if g.jlpt_level == level and g.id not in used and g.in_jft] if jft else in_class
    return [PatternChoice(pattern=g.pattern, row="", item=g, in_class=not jft) for g in extra] + listed


def _check(body: PatternIn, *, need_meaning: bool = True) -> None:
    if not gs.normalize(body.pattern):
        raise _err(422, "invalid_pattern", "Pola tidak boleh kosong")
    if need_meaning and not body.meaning_id:
        raise _err(422, "meaning_required", "Isi arti pola dalam bahasa Indonesia")


def save(db: Session, user: User, body: PatternIn) -> PatternOut:
    if old := _shared(db, body.pattern):
        # Sudah ada: dipakai, tidak ditimpa. Program JFT cukup menandainya.
        if body.program == "jft":
            old.in_jft = True
        return _out(db, user, old, False)
    _check(body, need_meaning=not body.from_video)
    ai = [f for f in body.ai_fields if f in gs.DRAFT_FIELDS or f == "romaji"]
    g = GrammarPattern(owner_id=None, jlpt_level=body.jlpt_level, in_jft=body.program == "jft", difficulty=body.difficulty,
                       level_source=GrammarLevelSource.USER, level_needs_review=False,
                       origin=ContentOrigin.AI_GENERATED if ai else ContentOrigin.USER,
                       # Admin memeriksa isinya sebelum menyimpan. Pola tanpa arti menunggu isi dari video dan belum terlihat siswa.
                       verification_status=VerificationStatus.VERIFIED if body.meaning_id else VerificationStatus.NEEDS_REVIEW,
                       sources=[], meaning_id="", formation="", reading="")
    gs.apply_draft(g, body)
    g.reading = g.reading or gs.example_reading(g.pattern) or g.pattern
    g.field_origin = gs.origins_for(body, ai)
    db.add(g)
    db.flush()
    audit.record(db, "grammar.created_for_class", user.id, "grammar_pattern", str(g.id), meta={"program": body.program, "level": body.jlpt_level})
    return _out(db, user, g, True)


def share(db: Session, user: User, body: JftShareIn) -> list[uuid.UUID]:
    """Pola kelas JLPT yang dipakai juga di kelas Grammar JFT (docs/188). Polanya tetap satu, jadi naskah, video, papan, dan
    subtitlenya sama di kedua kelas. Hanya pola bersama, pola pribadi satu akun tidak pernah masuk kelas."""
    changed = []
    for ids, on in ((body.on, True), (body.off, False)):
        for g in db.scalars(select(GrammarPattern).where(GrammarPattern.id.in_(ids), GrammarPattern.owner_id.is_(None))):
            if g.in_jft != on:
                g.in_jft = on
                changed.append(g.id)
                audit.record(db, "grammar.jft_share", user.id, "grammar_pattern", str(g.id), meta={"on": on})
    db.flush()
    return changed


# ------------------------------------------------------------------ materi dari ucapan video HeyGen

FROM_VIDEO = ("explanation di from_document adalah ucapan lengkap video pelajaran pola ini. Isi semua kolom hanya dari ucapan itu. "
              "Contoh kalimat: pakai kalimat Jepang yang diucapkan di video, betulkan ejaannya bila salah dengar, dan jangan menambah contoh "
              "lain selama video sudah memberi contoh. Kolom yang tidak dibahas di video dikosongkan, kecuali arti dan rumus.")


FROM_FILE = " Teks sebelum tanda [ucapan video] adalah materi tertulis guru. Pakai juga isinya, dan utamakan tulisannya bila ejaannya berbeda."


def draft_of(db: Session, key: str) -> GrammarPattern | None:
    kind, _, ref = key.partition(":")
    g = db.get(GrammarPattern, uuid.UUID(ref)) if kind == "grammar" else None
    return g if g is not None and gs.is_draft(g) else None


def fill(db: Session, user: User, g: GrammarPattern, heard: str, material: str = "") -> None:
    """Isi kolom yang kosong dari ucapan video. Tulisan guru tidak diubah. Tetap draf sampai admin menyetujui videonya."""
    source = f"{material[:4000]}\n\n[ucapan video]\n{heard}" if material else heard
    out = gs.assist(db, user, AssistIn(pattern=g.pattern, request=FROM_VIDEO + (FROM_FILE if material else "")), heard=source[:8000])
    take(g, out.draft)


def take(g: GrammarPattern, d: GrammarDraft) -> None:
    """Kolom yang masih kosong diisi draf AI, tulisan guru tidak diubah."""
    taken = []
    for f in gs.DRAFT_TEXT_FIELDS:
        if not getattr(g, f, None) and getattr(d, f, None):
            setattr(g, f, getattr(d, f))
            taken.append(f)
    if not g.examples and d.examples:
        g.examples = gs.store_examples(d.examples)
        taken.append("examples")
    if not g.similar and d.similar:
        g.similar = [s.model_dump() for s in d.similar]
        taken.append("similar")
    g.field_origin = {**(g.field_origin or {}), **dict.fromkeys(taken, "ai_generated")}
    if taken:
        g.origin = ContentOrigin.AI_GENERATED


def _editable(db: Session, gid: uuid.UUID) -> GrammarPattern:
    g = db.get(GrammarPattern, gid)
    if g is None:
        raise _err(404, "not_found", "Pola grammar tidak ditemukan")
    if g.owner_id is not None or g.level_source != GrammarLevelSource.USER:
        raise _err(403, "not_editable", "Hanya pola yang ditambahkan lewat Add Material yang bisa diubah di sini")
    return g


def edit(db: Session, user: User, gid: uuid.UUID, body: PatternIn) -> PatternOut:
    g = _editable(db, gid)
    _check(body)
    dup = _shared(db, body.pattern)
    if dup is not None and dup.id != g.id:
        raise _err(409, "duplicate", f"Pola {dup.pattern} sudah ada di N{dup.jlpt_level}")
    gs.apply_draft(g, body)
    g.reading = g.reading or gs.example_reading(g.pattern) or g.pattern
    g.field_origin = gs.origins_for(body, body.ai_fields)
    # Tanda JFT hanya dilepas lewat daftar "Dipakai juga di JFT" (docs/188), tidak ikut hilang saat polanya diedit dari kelas JLPT
    g.jlpt_level, g.in_jft = body.jlpt_level, g.in_jft or body.program == "jft"
    g.verification_status = VerificationStatus.VERIFIED
    db.flush()
    audit.record(db, "grammar.edited_for_class", user.id, "grammar_pattern", str(g.id))
    return _out(db, user, g, False)


def delete(db: Session, user: User, gid: uuid.UUID) -> None:
    g = _editable(db, gid)
    key = f"grammar:{gid}"
    for model in (LessonExplainer, ExplainerVideo):
        if db.scalar(select(model.id).where(model.target_key == key, model.status != "archived").limit(1)):
            raise _err(409, "in_use", "Pola ini masih punya naskah atau video. Hapus naskah dan videonya dulu.")
    db.delete(g)
    audit.record(db, "grammar.deleted_for_class", user.id, "grammar_pattern", str(gid))
