"""Pola kalimat baru dari Add Material (docs/70): guru mengetik pola yang belum ada di Grammar Library, AI atau guru mengisi
materinya, lalu pola itu langsung bisa dipakai untuk naskah AI dan video HeyGen.

Pola yang ditulis di sini milik MANABI (owner_id NULL), jadi terlihat semua siswa di Grammar Learning levelnya. Program JFT
menandainya in_jft supaya tampil juga di kelas Grammar JFT. Pola bawaan (seed) tetap tidak bisa diubah dari sini."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ExplainerVideo, GrammarPattern, GrammarUserState, LessonExplainer, User
from app.models.enums import ContentOrigin, GrammarLevelSource, VerificationStatus
from app.schemas.explainer import PatternIn, PatternOut, PatternSuggestIn
from app.schemas.grammar import AssistIn, AssistOut
from app.services import audit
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


def _check(body: PatternIn) -> None:
    if not gs.normalize(body.pattern):
        raise _err(422, "invalid_pattern", "Pola tidak boleh kosong")
    if not body.meaning_id:
        raise _err(422, "meaning_required", "Isi arti pola dalam bahasa Indonesia")
    if not body.examples:
        raise _err(422, "example_required", "Isi minimal satu contoh kalimat")


def save(db: Session, user: User, body: PatternIn) -> PatternOut:
    if old := _shared(db, body.pattern):
        # Sudah ada: dipakai, tidak ditimpa. Program JFT cukup menandainya.
        if body.program == "jft":
            old.in_jft = True
        return _out(db, user, old, False)
    _check(body)
    ai = [f for f in body.ai_fields if f in gs.DRAFT_FIELDS or f == "romaji"]
    g = GrammarPattern(owner_id=None, jlpt_level=body.jlpt_level, in_jft=body.program == "jft", difficulty=body.difficulty,
                       level_source=GrammarLevelSource.USER, level_needs_review=False,
                       origin=ContentOrigin.AI_GENERATED if ai else ContentOrigin.USER,
                       verification_status=VerificationStatus.VERIFIED,  # admin memeriksa isinya sebelum menyimpan
                       sources=[], meaning_id="", formation="", reading="")
    gs.apply_draft(g, body)
    g.reading = g.reading or gs.example_reading(g.pattern) or g.pattern
    g.field_origin = gs.origins_for(body, ai)
    db.add(g)
    db.flush()
    audit.record(db, "grammar.created_for_class", user.id, "grammar_pattern", str(g.id), meta={"program": body.program, "level": body.jlpt_level})
    return _out(db, user, g, True)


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
    g.jlpt_level, g.in_jft = body.jlpt_level, body.program == "jft"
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
