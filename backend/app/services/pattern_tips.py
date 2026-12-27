"""コツ setiap pola kalimat (docs/153): bagian tetap di semua papan pembahasan pola.

Aturan yang dijaga di sini, bukan di halaman:
- Siswa hanya menerima `live`, yaitu isi yang disetujui akun official. Draf tidak pernah ikut terkirim.
- AI menulis hanya dari materi pola itu sendiri, lalu memeriksanya lagi di panggilan kedua. Yang diragukan ditandai dan tidak ikut
  disetujui sekaligus. Kutipan Jepang yang tidak ada di materi juga dianggap meragukan.
- Pola yang materinya belum cukup tidak dikirim ke AI. Guru tetap bisa menulis sendiri.
- Materi yang berubah setelah draf ditulis membuat draf itu tidak bisa disetujui.
"""
import hashlib
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import and_, delete, func, not_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, defer

from app.ai.pattern_tip import CHECK_SYSTEM, TIP_SYSTEM, TIP_VERSION, PatternTipBatch, PatternTipChecks, check_prompt, tip_prompt
from app.core.config import get_settings
from app.models import GrammarPattern, PatternTip, User
from app.models.enums import GrammarLevelSource, VerificationStatus
from app.schemas.explainer import MaterialIn
from app.schemas.pattern_tip import (
    ApproveOut, RewriteIn, Skipped, TipCell, TipIn, TipOut, TipOverview, TipPage, TipReview, TipShown, TipTarget, TipText, WriteIn,
)
from app.services import audit

log = logging.getLogger("app.pattern_tips")
BATCH = 4
STALE = timedelta(minutes=12)   # lebih lama dari dua panggilan AI terpanjang
P, G = PatternTip, GrammarPattern
BUSY = ("queued", "writing")
WITHDRAWN, DISCARDED = "pattern_tips.withdrawn", "pattern_tips.discarded"
LANGS = ("id", "en", "ja")
STOPPED = "Penulisan terhenti di tengah jalan. Tekan tulis lagi untuk melanjutkan."
NO_TIP = "Materinya tidak cukup untuk trik yang pasti benar. Tulis sendiri, atau lengkapi materi polanya dulu."
_QUOTE = re.compile(r"[぀-ヿ㐀-鿿々〆ー]{4,}")
_KANJI = re.compile(r"[㐀-鿿々]")


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


# ------------------------------------------------------------------ yang dilihat siswa

def live(db: Session, keys: list[str]) -> dict[str, dict]:
    """{kunci materi: {id, en, ja}} yang sudah disetujui."""
    rows = db.execute(select(P.target_key, P.live).where(P.target_key.in_(keys), P.live.is_not(None))) if keys else []
    return {k: {x: c.get(x, "") for x in LANGS} for k, c in rows if c}


def shown(db: Session, keys: list[str]) -> list[TipShown]:
    return [TipShown(key=k, **c) for k, c in live(db, keys).items()]


def missing(db: Session, key: str) -> bool:
    """Pembahasan pola yang papannya belum punya コツ."""
    return key.startswith("grammar:") and not live(db, [key])


# ------------------------------------------------------------------ materi pola

def _uid(key: str) -> uuid.UUID | None:
    kind, _, ref = key.partition(":")
    return uuid.UUID(ref) if kind == "grammar" else None


def _load(db: Session, keys: list[str]) -> dict[str, GrammarPattern]:
    ids = [i for i in map(_uid, keys) if i]
    rows = db.scalars(select(G).where(G.id.in_(ids), G.owner_id.is_(None)).options(defer(G.embedding))) if ids else []
    return {f"grammar:{g.id}": g for g in rows}


def _text(x: GrammarPattern | dict) -> str:
    """Materi pola untuk AI. Soal Question Bank sengaja tidak ikut, supaya コツ tidak membocorkan jawabannya."""
    if isinstance(x, dict):
        mean = x.get("meaning") or {}
        rows = [("Pola", x["title"]), ("Arti", mean.get("id")), ("Meaning", mean.get("en")), ("Rumus", x.get("formation")), ("Penjelasan", x.get("text"))]
        examples, similar = x.get("examples") or [], []
    else:
        rows = [("Pola", x.pattern), ("Arti", x.meaning_id), ("Meaning", x.meaning_en), ("Rumus", x.formation), ("Sambungan", x.connections),
                ("Penjelasan", x.explanation_id), ("Explanation", x.explanation_en), ("Nuansa", x.nuance), ("Catatan pemakaian", x.usage_notes),
                ("Tingkat kesopanan", x.formality), ("Kesalahan umum", x.common_mistakes), ("Tips ujian", x.exam_tips)]
        examples, similar = (x.examples or [])[:6], (x.similar or [])[:4]
    out = [f"{a}: {b}" for a, b in rows if b]
    out += [f"Contoh: {e['ja']} | {e.get('id') or e.get('en') or ''}" for e in examples if e.get("ja")]
    out += [f"Pola mirip: {s['pattern']}: {s.get('difference_id') or ''}" for s in similar if s.get("pattern")]
    return "\n".join(out)


def _enough(x: GrammarPattern | dict) -> bool:
    if isinstance(x, dict):
        return bool(x.get("text") or x.get("examples"))
    return bool((x.meaning_id or x.meaning_en) and (x.formation or x.explanation_id or x.examples or x.exam_tips))


def _print(x: GrammarPattern | dict) -> str:
    return hashlib.sha256(_text(x).encode()).hexdigest()


def _classes(db: Session) -> dict[str, tuple[int, GrammarPattern]]:
    """Pola di roadmap Grammar Smart Classroom dan levelnya, dengan aturan yang sama dengan lesson_pattern.choices (docs/147)."""
    from app.services import grammar_book
    draft = and_(G.level_source == GrammarLevelSource.USER, G.verification_status == VerificationStatus.NEEDS_REVIEW)
    rows = {g.id: g for g in db.scalars(select(G).where(G.owner_id.is_(None), not_(draft)).options(defer(G.embedding)).order_by(G.jlpt_level.desc(), G.code))}
    stay, out = grammar_book.with_video(db), {}
    books = {level: grammar_book.grammar_ids(db, level) for level in range(1, 6)}
    for level, ids in books.items():
        out |= {i: level for i in ids if i in rows}
    for i, g in rows.items():
        if not books.get(g.jlpt_level) or i in stay:
            out.setdefault(i, g.jlpt_level)
    return {f"grammar:{i}": (out[i], g) for i, g in rows.items() if i in out}


# ------------------------------------------------------------------ hitungan

def _release(db: Session) -> None:
    """Backend dimulai ulang saat AI menulis: jangan biarkan antreannya menggantung."""
    last = db.scalar(select(func.max(P.updated_at)).where(P.status.in_(BUSY)))
    if last and last < datetime.now(UTC) - STALE:
        db.execute(update(P).where(P.status.in_(BUSY)).values(status="failed", error=STOPPED, updated_at=datetime.now(UTC)))


def overview(db: Session) -> TipOverview:
    from app.services import tip_fill
    _release(db)
    rows = {k: (status, on) for k, status, on in db.execute(select(P.target_key, P.status, P.live.is_not(None)))}
    cells = {n: TipCell(level=n, total=0, live=0, todo=0, open=0, thin=0) for n in range(5, 0, -1)}
    classes = _classes(db)
    for k, (level, g) in classes.items():
        c, (status, on) = cells[level], rows.get(k, ("", False))
        c.total += 1
        c.live += on
        if not on and status in ("", "failed"):
            c.open += 1
            if _enough(g):
                c.todo += 1
            else:
                c.thin += 1
    known = _load(db, list(rows))
    states = [s for k, (s, _) in rows.items() if k in known or k.startswith("lesson:")]
    error = db.scalar(select(P.error).where(P.status == "failed").order_by(P.updated_at.desc()).limit(1))
    return TipOverview(ai=get_settings().resolved_ai_provider != "none", cells=list(cells.values()),
                       jft={k: "live" if on else s for k, (s, on) in rows.items() if k.startswith("lesson:")},
                       working=sum(s in BUSY for s in states), ready=states.count("ready"), failed=states.count("failed"), error=error,
                       auto=tip_fill.overview(db))


# ------------------------------------------------------------------ menulis

def _source(db: Session, body: TipTarget) -> GrammarPattern | dict:
    if _uid(body.key) is None:
        if body.material is None:
            raise _err(422, "material_required", "Isi pelajaran belum dikirim")
        return _dump(body.material)
    if g := _load(db, [body.key]).get(body.key):
        return g
    raise _err(404, "not_found", "Pola grammar tidak ditemukan")


def _dump(m: MaterialIn) -> dict:
    return m.model_dump(exclude={"questions"})


def start(db: Session, admin: User, body: WriteIn) -> None:
    from app.services.ai_service import ensure_ai
    if body.ai:
        ensure_ai(db, admin)
    _release(db)
    if db.scalar(select(func.count()).select_from(P).where(P.status.in_(BUSY))):
        raise _err(409, "writing", "AI masih menulis. Tunggu sampai selesai atau hentikan dulu.")
    if body.lessons:
        found = {b.key: _source(db, b) for b in body.lessons}
    else:
        found = {k: g for k, (level, g) in _classes(db).items() if body.level in (None, level)}
    rows = dict(db.execute(select(P.target_key, P.status)).all())
    # Yang tadi gagal belakangan, supaya tidak menghalangi yang lain
    todo = sorted((k for k, x in found.items() if rows.get(k) in (None, "failed") and (not body.ai or _enough(x))), key=lambda k: k in rows)[:body.count]
    if not todo:
        raise _err(409, "nothing_to_write", "Tidak ada pola yang perlu ditulis di pilihan ini.")
    now = datetime.now(UTC)
    values = [{"target_key": k, "status": "queued" if body.ai else "ready", "content": dict.fromkeys(LANGS, ""), "material": x if isinstance(x, dict) else None,
               "fingerprint": _print(x), "review": TipReview().model_dump(), "by_ai": body.ai, "edited": False, "error": None, "model": None,
               "created_by": admin.id, "created_at": now + timedelta(microseconds=i), "updated_at": now}
              for i, k in enumerate(todo) for x in [found[k]]]
    stmt = insert(P).values(values)
    # `live` tidak disentuh: コツ yang sudah tampil tetap tampil sampai penggantinya disetujui
    db.execute(stmt.on_conflict_do_update(index_elements=[P.target_key], set_={k: stmt.excluded[k] for k in values[0] if k != "target_key"}, where=P.status == "failed"))
    audit.record(db, "pattern_tips.write", admin.id, "pattern_tip", None, meta={"count": len(todo), "ai": body.ai})


def stop(db: Session) -> None:
    """Yang belum mulai dibatalkan. Yang sedang ditulis diselesaikan dulu."""
    db.execute(delete(P).where(P.status == "queued", P.live.is_(None)))
    db.execute(update(P).where(P.status == "queued").values(status="done", content=P.live))


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\s*[—–]\s*", ", ", text or "")).replace(";", ",").strip()[:400]


def _strange(text: dict, material: str) -> str | None:
    """Kutipan Jepang di versi Indonesia dan Inggris harus ada di materi."""
    corpus = re.sub(r"\s", "", material)
    return next((q for x in ("id", "en") for q in _QUOTE.findall(text[x]) if _KANJI.search(q) and q not in corpus), None)


def _write(db: Session, user: User, sources: list, note: str = "") -> tuple[list[dict | None], str]:
    """[{content, review, fingerprint}] seurut sources. None = AI merasa materinya tidak cukup."""
    from app.services.ai_service import _call
    texts = [_text(x) for x in sources]
    res, usage = _call(db, user, system=TIP_SYSTEM, content=tip_prompt(texts, note), schema=PatternTipBatch, prompt_version=TIP_VERSION, purpose="pattern_tip")
    found = {t.n: {x: _clean(getattr(t, x)) for x in LANGS} for t in res.tips}
    made = [(i, found[i + 1]) for i in range(len(texts)) if all(found.get(i + 1, {"id": ""}).values())]
    out: list[dict | None] = [None] * len(texts)
    if not made:
        return out, usage.model
    res, _ = _call(db, user, system=CHECK_SYSTEM, content=check_prompt([(texts[i], t) for i, t in made]), schema=PatternTipChecks,
                   prompt_version=TIP_VERSION, purpose="pattern_tip_check")
    checks = {c.n: c for c in res.checks}
    for n, (i, t) in enumerate(made, 1):
        c = checks.get(n)
        if quote := _strange(t, texts[i]):
            review = TipReview(state="differ", problem=f"Tulisan Jepang ini tidak ada di materi polanya: {quote}")
        elif c is None:
            review = TipReview(state="differ", problem="Pemeriksaan ulang tidak memberi hasil untuk pola ini.")
        else:
            review = TipReview(state="match" if c.ok else "differ", problem="" if c.ok else _clean(c.problem))
        out[i] = {"content": t, "review": review.model_dump(), "fingerprint": _print(sources[i])}
    return out, usage.model


def _put(p: PatternTip, m: dict | None, model: str | None, error: str) -> None:
    p.updated_at = datetime.now(UTC)
    if m is None:
        p.status, p.error = "failed", error
    else:
        p.status, p.error, p.model, p.by_ai, p.edited = "ready", None, model, True, False
        p.content, p.review, p.fingerprint = m["content"], m["review"], m["fingerprint"]


def _claim(db: Session) -> list[str]:
    rows = list(db.scalars(select(P).where(P.status == "queued").order_by(P.created_at).limit(BATCH).with_for_update(skip_locked=True)))
    for p in rows:
        p.status = "writing"
    keys = [p.target_key for p in rows]
    db.flush()
    if keys:
        db.execute(update(P).where(P.status.in_(BUSY)).values(updated_at=datetime.now(UTC)))   # tanda penulisnya masih jalan
    return keys


def run(user_id: uuid.UUID) -> None:
    """Latar belakang dengan sesi sendiri. Setiap kelompok langsung disimpan, jadi halaman melihat kemajuan yang nyata."""
    from app.db.session import SessionLocal
    from app.services.quiz_service import _message
    failed = 0
    while True:
        with SessionLocal() as db:
            keys, user = _claim(db), db.get(User, user_id)
            db.commit()
            if not keys or user is None:
                return
            made, model, error = {}, None, None
            try:
                sources = {**_load(db, keys), **{p.target_key: p.material for p in db.scalars(select(P).where(P.target_key.in_(keys), P.material.is_not(None)))}}
                todo = [k for k in keys if k in sources]
                if todo:
                    done, model = _write(db, user, [sources[k] for k in todo])
                    made = dict(zip(todo, done, strict=True))
            except HTTPException as e:
                error = _message(e)
            except Exception as e:  # noqa: BLE001 - status harus selalu selesai
                log.exception("kotsu pola gagal ditulis")
                db.rollback()
                error = f"Gagal ditulis ({type(e).__name__})"
            failed = failed + 1 if error else 0
            db.commit()     # catatan pemakaian AI
            for p in db.scalars(select(P).where(P.target_key.in_(keys), P.status == "writing").with_for_update().execution_options(populate_existing=True)):
                _put(p, made.get(p.target_key), model, error or NO_TIP)
            if failed >= 2:     # AI sedang bermasalah: sisanya dikembalikan, bukan ditandai gagal satu per satu
                stop(db)
            db.commit()


# ------------------------------------------------------------------ meninjau

def _row(db: Session, key: str) -> PatternTip | None:
    return db.scalar(select(P).where(P.target_key == key).with_for_update().execution_options(populate_existing=True))


def _outs(db: Session, rows: list[PatternTip]) -> list[TipOut]:
    known, classes = _load(db, [p.target_key for p in rows]), {}
    if known:
        classes = {k: level for k, (level, _) in _classes(db).items()}
    out = []
    for p in rows:
        x = known.get(p.target_key) or p.material
        if x is not None:
            out.append(_out(p.target_key, x, p, classes.get(p.target_key)))
    return out


def _out(key: str, x: GrammarPattern | dict, p: PatternTip | None, level: int | None) -> TipOut:
    if isinstance(x, dict):
        about = {"pattern": x["title"], "level": None, "meaning": (x.get("meaning") or {}).get("id", ""), "formation": x.get("formation") or "", "basis": ""}
    else:
        about = {"pattern": x.pattern, "level": level or x.jlpt_level, "meaning": x.meaning_id or x.meaning_en or "", "formation": x.formation or "", "basis": x.exam_tips or ""}
    if p is None:
        return TipOut(key=key, **about, status="none", content=TipText(), live=None, by_ai=False, edited=False, changed=False, review=TipReview(), error=None)
    return TipOut(key=key, **about, status=p.status, content=TipText(**p.content), live=TipText(**p.live) if p.live else None, by_ai=p.by_ai, edited=p.edited,
                  changed=p.status in ("ready", "done") and p.fingerprint != _print(x), review=TipReview(**p.review), error=p.error)


def page(db: Session, show: str, offset: int, limit: int) -> TipPage:
    """draft = semua yang menunggu, look = yang diragukan atau belum diperiksa, live = yang sudah tampil ke siswa."""
    rows = list(db.scalars(select(P).where(P.status == ("done" if show == "live" else "ready")).order_by(P.created_at, P.target_key)))
    items = _outs(db, rows)
    good = [x.key for x in items if x.status == "ready" and x.review.state == "match" and not x.changed and x.content.id]
    if show == "look":
        items = [x for x in items if x.key not in good]
    return TipPage(total=len(items), good=good[:200], items=items[offset:offset + limit])


def one(db: Session, key: str) -> TipOut:
    p = db.get(P, key, populate_existing=True)
    x = _load(db, [key]).get(key) if _uid(key) else (p.material if p else {"title": ""})
    if x is None:
        raise _err(404, "not_found", "Pola grammar tidak ditemukan")
    return _out(key, x, p, None)


def edit(db: Session, admin: User, body: TipIn) -> None:
    """Tulisan guru. コツ yang sudah tampil langsung berganti, karena yang menyimpan adalah penyetujunya."""
    x, p = _source(db, body), _row(db, body.key)
    if p is not None and p.status in BUSY:
        raise _err(409, "writing", "AI masih menulis コツ pola ini. Tunggu sebentar.")
    new = {k: _clean(v) for k, v in body.content.model_dump().items()}
    if p is None:
        p = PatternTip(target_key=body.key, status="ready", by_ai=False, created_by=admin.id)
        db.add(p)
    if p.status == "done" and not new["id"]:
        raise _err(422, "tip_empty", "Isi dulu versi Indonesianya. Untuk menariknya dari siswa, tekan Tarik dari siswa.")
    if new != p.content:
        p.edited, p.review = True, TipReview().model_dump()
    p.content, p.fingerprint, p.error = new, _print(x), None
    p.material = x if isinstance(x, dict) else None
    p.updated_at = datetime.now(UTC)
    if p.status == "done":
        p.live, p.approved_by = new, admin.id
        audit.record(db, "pattern_tips.approved", admin.id, "pattern_tip", None, meta={"keys": [body.key]})
    else:
        p.status = "ready"
    db.flush()


def rewrite(db: Session, admin: User, body: RewriteIn) -> None:
    """Tulis satu コツ dengan AI. Yang sedang tampil ke siswa tetap tampil sampai penggantinya disetujui."""
    from app.services.ai_service import ensure_ai
    ensure_ai(db, admin)
    x = _source(db, body)
    if not _enough(x):
        raise _err(422, "material_thin", NO_TIP)
    (made,), model = _write(db, admin, [x], body.note.strip())
    db.commit()
    if made is None:
        raise _err(502, "ai_empty", NO_TIP)
    p = _row(db, body.key)
    if p is None:
        p = PatternTip(target_key=body.key, created_by=admin.id)
        db.add(p)
    elif p.status in BUSY:
        raise _err(409, "writing", "AI masih menulis コツ pola ini. Tunggu sebentar.")
    p.material = x if isinstance(x, dict) else None
    _put(p, made, model, "")
    db.flush()


def discard(db: Session, admin: User, key: str) -> None:
    """Draf dibuang dan yang tampil ke siswa kembali menjadi isinya. Yang sudah tampil ditarik dari siswa."""
    p = _row(db, key)
    if p is None or p.status in BUSY:
        raise _err(404, "not_found", "Draf コツ ini sudah tidak ada.")
    if p.live and p.status != "done":
        p.status, p.content, p.error, p.review, p.edited = "done", p.live, None, TipReview().model_dump(), True
        p.updated_at = datetime.now(UTC)
        return
    # Dicatat juga supaya pengisi otomatis tidak menulis lagi yang sudah dibuang (tip_fill.py)
    audit.record(db, WITHDRAWN if p.live else DISCARDED, admin.id, "pattern_tip", None, meta={"keys": [key]})
    db.delete(p)


def approve(db: Session, admin: User, keys: list[str]) -> ApproveOut:
    """Satu-satunya jalan draf dilihat siswa."""
    keys = list(dict.fromkeys(keys))
    rows = {p.target_key: p for p in db.scalars(select(P).where(P.target_key.in_(keys), P.status == "ready").order_by(P.target_key)
                                                .with_for_update().execution_options(populate_existing=True))}
    seen, skipped, done = {x.key: x for x in _outs(db, list(rows.values()))}, [], []
    for k in keys:
        x = seen.get(k)
        if x is None or x.changed or not x.content.id:
            skipped.append(Skipped(key=k, code="gone" if x is None else "changed" if x.changed else "empty"))
            continue
        p = rows[k]
        p.live, p.status, p.approved_by, p.updated_at = p.content, "done", admin.id, datetime.now(UTC)
        done.append(k)
    if done:
        audit.record(db, "pattern_tips.approved", admin.id, "pattern_tip", None, meta={"keys": done})
    db.flush()
    return ApproveOut(approved=len(done), skipped=skipped)
