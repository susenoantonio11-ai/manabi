"""コツ diisi otomatis untuk pola yang pembahasannya sudah disetujui tetapi belum punya コツ (docs/153, diminta user 2026-12-27).

- Hasilnya SELALU draf yang sudah diperiksa ulang. Siswa baru melihatnya setelah akun official menyetujui (pilihan user 2026-12-27).
- Menyala sejak awal, bisa dihentikan di meja コツ pola. Paling banyak TIP_FILL_DAILY_LIMIT kelompok per 24 jam.
- Tidak menimpa apa pun: hanya pola tanpa draf yang ditulis. Draf yang dibuang atau コツ yang ditarik admin tidak ditulis lagi.
"""
from collections import Counter
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import AuditLog, ExplainerVideo, LessonExplainer, PatternTip, SiteSetting, User
from app.schemas.pattern_tip import TipAuto
from app.services import audit, background_fill, pattern_tips as tips
from app.services.explainer_service import _keys_match

SETTING = "tip_fill"
TRIED = "pattern_tips.fill"
JFT = "lesson:jft-grammar-"
_FIELDS = ("title", "meaning", "formation", "text")


def _on(row: SiteSetting | None) -> bool:
    return row is None or row.value == "on"


def switch(db: Session, admin: User, on: bool) -> None:
    background_fill.switch(db, admin, SETTING, "pattern_tips.fill_switch", on)


def approved(db: Session) -> dict[str, tips.GrammarPattern | dict]:
    """{kunci: materi} pola yang pembahasannya bisa ditonton siswa, yang terbaru dulu. Isi pelajaran JFT dari salinan di pembahasannya."""
    rows = sorted((x for m in (LessonExplainer, ExplainerVideo) for x in db.scalars(select(m).where(m.status == "approved", m.target_key.startswith("grammar:") | m.target_key.startswith(JFT)))
                   if _keys_match(db, x)), key=lambda x: x.created_at, reverse=True)
    known = tips._load(db, [x.target_key for x in rows])
    out: dict = {}
    for x in rows:
        if x.target_key.startswith(JFT):
            out.setdefault(x.target_key, {**{k: x.source.get(k) for k in _FIELDS},
                                          "examples": [{k: e.get(k) for k in tips.LANGS} for e in x.source.get("examples") or []]})
        elif g := known.get(x.target_key):
            out.setdefault(x.target_key, g)
    return out


def _todo(db: Session, found: dict, tried: Counter) -> tuple[list[str], int]:
    """(yang akan ditulis, banyaknya yang hanya bisa ditulis sendiri)."""
    rows = {p.target_key: p for p in db.scalars(select(PatternTip).where(PatternTip.target_key.in_(found)))}
    gone = {k for meta in db.scalars(select(AuditLog.meta).where(AuditLog.action.in_((tips.WITHDRAWN, tips.DISCARDED)))) for k in meta.get("keys", [])}
    todo, own = [], 0
    for key, x in found.items():
        p = rows.get(key)
        if p and p.status != "failed":
            continue        # sudah tampil, menunggu persetujuan, atau sedang ditulis
        if p and p.live:
            continue
        # AI sudah menilai materinya tidak cukup dan materinya belum berubah
        thin = not tips._enough(x) or (p and p.error == tips.NO_TIP and p.fingerprint == tips._print(x))
        if thin or key in gone or tried[key] >= background_fill.MAX_FAILED:
            own += 1
        else:
            todo.append(key)
    return sorted(todo, key=lambda k: tried[k]), own


def _tried(failed: list[AuditLog]) -> Counter:
    return Counter(k for x in failed if x.meta["code"] not in background_fill.AI_DOWN for k in x.meta["keys"])


def overview(db: Session) -> TipAuto:
    row, found = background_fill.setting(db, SETTING), approved(db)
    failed = background_fill.failures(db, TRIED, row)
    todo, own = _todo(db, found, _tried(failed))
    return TipAuto(on=_on(row), total=len(found), todo=len(todo), self_only=own, used=background_fill.used(db, TRIED), limit=get_settings().tip_fill_daily_limit,
                   size=tips.BATCH, paused_until=background_fill.paused(failed), error=failed[0].meta.get("message") if failed and todo else None)


def step(db: Session) -> bool:
    """Satu kelompok pola: ditulis, lalu diperiksa ulang. False = tidak ada yang bisa dikerjakan sekarang."""
    row, s = background_fill.setting(db, SETTING), get_settings()
    if not _on(row) or s.resolved_ai_provider == "none" or background_fill.used(db, TRIED) >= s.tip_fill_daily_limit:
        return False
    if db.scalar(select(func.count()).select_from(PatternTip).where(PatternTip.status.in_(tips.BUSY))):
        return False        # admin sedang menulis lewat meja コツ
    failed = background_fill.failures(db, TRIED, row)
    if background_fill.paused(failed):
        return False
    found, tried = approved(db), _tried(failed)
    todo, _ = _todo(db, found, tried)
    if not todo:
        return False
    # Yang pernah gagal dicoba sendirian, supaya tidak ikut menggagalkan yang lain
    keys = [k for k in todo if not tried[k]][:tips.BATCH] or todo[:1]
    sources, meta = [found[k] for k in keys], {"keys": keys}
    values = [(k, x if isinstance(x, dict) else None, tips._print(x)) for k, x in zip(keys, sources, strict=True)]
    try:
        made, model = tips._write(db, None, sources)
        for (key, material, print_), m in zip(values, made, strict=True):
            _save(db, key, material, print_, m, model)
    except Exception as e:  # noqa: BLE001 - dicatat, supaya isi yang sama tidak dicoba tanpa henti
        db.rollback()
        meta |= background_fill.reason(e, "コツ")
    audit.record(db, TRIED, None, "pattern_tip", None, meta=meta)
    db.commit()
    return True


def _save(db: Session, key: str, material: dict | None, print_: str, m: dict | None, model: str) -> None:
    now = datetime.now(UTC)
    v = {"target_key": key, "status": "ready" if m else "failed", "content": m["content"] if m else dict.fromkeys(tips.LANGS, ""), "material": material, "fingerprint": print_,
         "review": m["review"] if m else {}, "by_ai": True, "edited": False, "error": None if m else tips.NO_TIP, "model": model, "created_at": now, "updated_at": now}
    stmt = insert(PatternTip).values(v)
    # Admin bisa menulis pola yang sama selama AI bekerja: tulisannya tidak ditimpa
    db.execute(stmt.on_conflict_do_update(index_elements=[PatternTip.target_key], set_={k: stmt.excluded[k] for k in v if k != "target_key"}, where=PatternTip.status == "failed"))


def run() -> None:
    background_fill.loop(SETTING, _on, step)
