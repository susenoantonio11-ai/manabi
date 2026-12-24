"""Naskah acuan: kalimat yang benar-benar dibacakan di video Sensei (docs/104), sumber subtitle dan sulih suara.

Suara di video HeyGen dibuat mesin dari sebuah naskah, jadi naskah itulah teks ucapan yang benar. Pengenal suara hanya dipakai untuk
menemukan DETIK tiap kalimat, tidak lagi untuk menulis kalimatnya. Asal naskah, dari yang paling pasti:
  manabi  video dibuat dari MANABI, naskahnya sudah ada di sini
  heygen  video dibuat di HeyGen lalu diunggah: naskahnya dibaca dari akun HeyGen (tanpa saldo), dicari dari nama berkas dan isinya
  paste   naskah ditempel admin
Setiap kalimat diberi kode tetap: nomor dan bahasanya (01 ID, 02 JA, 03 ID+JA), supaya bahasa tiap kalimat tidak ditebak dari bunyi.

Video yang belum ditinjau langsung memakai teksnya. Video tayang atau yang sudah disimpan admin hanya mendapat usulan."""
import logging
import re
import time
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import ExplainerVideo, User
from app.schemas.explainer_video import SpokenOut
from app.services import audit, furigana, heygen, video_board
from app.services.explainer_service import _clean, _err

log = logging.getLogger("app.spoken_script")
DONE = ("review", "approved", "rejected")
AGAIN = timedelta(hours=6)     # naskah belum ditemukan: dicari lagi setelah ini
TRIES = 4
SURE = 0.75                    # bagian naskah yang harus terdengar bila judul videonya tidak sama
EXACT = 0.8                    # naskah tempelan yang terdengar sebanyak ini dianggap naskah yang dibacakan
_LATIN = re.compile(r"[A-Za-zÀ-ɏ]{2,}")
_TAG = re.compile(r"<[^<>]*>|\[[^\[\]]{1,400}\]")   # tag gestur bisa berupa kalimat panjang
_RUBY = re.compile(r"([一-鿿々]+)([ぁ-ゖ]+)")
_GREET = re.compile(r"\bmin+a[ -]?san\b", re.I)
_FILE = re.compile(r"\.(?:mp4|mov|webm)$|[_ ]\d{3,4}p(?=\W|$)|\(\d+\)|\(dibuat di MANABI\)", re.I)


def _now() -> datetime:
    return datetime.now(UTC)


# ------------------------------------------------------------------ pola naskah

def lang_of(text: str, lang: str) -> str:
    """Kode bahasa satu kalimat: ja, bahasa pengantar, atau pengantar+ja."""
    if not video_board.japanese(text):
        return lang
    return f"{lang}+ja" if _LATIN.search(text) and lang != "ja" else "ja"


def _plain(text: str) -> str:
    """今日きょうの授業じゅぎょう = teks yang disalin bersama furigananya. Bacaannya dibuang, karena yang tertulis ganda bukan kalimatnya."""
    def one(m: re.Match) -> str:
        def read(t: str) -> str:
            return furigana.kata_to_hira(furigana.reading_text(furigana.tokens(t)))
        kanji, kana = m.groups()
        alone = len(read(kanji)) if len(kanji) == 1 and kana.startswith(read(kanji)) else 0  # 次つぎの = 次の, bukan 次ぎの
        for n in sorted(range(1, len(kana) + 1), key=lambda n: (n != alone, n)):
            if read(kanji + kana[n:]) == kana:
                hits.append(n)
                return kanji + kana[n:]
        return m.group()

    hits: list[int] = []
    out = _RUBY.sub(one, text)
    return out if len(hits) > 1 else text  # satu kebetulan saja belum berarti furigana


def split(raw: str) -> list[str]:
    """Naskah HeyGen atau tempelan menjadi kalimat tanpa tag nada, jeda, gestur, dan furigana."""
    out = []
    raw = _GREET.sub("皆さん", re.sub(r"([。！？!?])\1+", r"\1", _TAG.sub(" ", raw)))
    for row in _plain(raw).replace("\\n", "\n").splitlines():
        row = re.sub(r"\s+", " ", _clean(row))
        row = re.sub(r"\s+(?=[,.!?、。！？])", "", row)
        row = re.sub(r"(?<=[ぁ-ゖァ-ー一-鿿、。！？])\s(?=[ぁ-ゖァ-ー一-鿿])", "", row)
        out += [s for s in video_board.sentences(row) if video_board.norm(s)]
    return out


def of_script(x: ExplainerVideo) -> list[str]:
    return [s for p in x.script for s in split(p["text"])]


def made(x: ExplainerVideo) -> bool:
    """Suaranya dibacakan mesin dari naskah di MANABI, jadi naskahnya pasti."""
    g = x.gen or {}
    return bool(x.script) and g.get("state") == "done" and not g.get("repair") and not (g.get("track") or {}).get("own") and not x.fixes


def sure(x: ExplainerVideo) -> bool:
    return bool(x.spoken and x.spoken.get("exact") and not x.spoken.get("proposal"))


# ------------------------------------------------------------------ mencocokkan

def _score(x: ExplainerVideo, lines: list[str]) -> float:
    return video_board.same("".join(map(video_board.norm, lines)), "".join(video_board.norm(h["text"]) for h in x.heard))


def fit(x: ExplainerVideo, lines: list[str], exact: bool) -> list[dict] | None:
    """Naskah dengan waktunya di video. None = bukan naskah video ini."""
    got = video_board.from_script([{"kind": "pattern", "ref": None, "text": t} for t in lines], x.heard, x.lang, exact, bool(x.fixes))
    if got is None:
        return None
    rows = got[1]
    # Kalimat yang diganti suaranya di MANABI (docs/70) sudah ditulis admin, jadi tidak kembali ke naskah lamanya
    said = {video_board.norm(f["text"]) for f in x.fixes if f.get("action") == "voice"}
    own = [{"start": c["start"], "end": c["end"], "text": c["text"]} for c in x.captions if not c.get("note") and video_board.norm(c["text"]) in said]
    if own:
        def gone(r: dict) -> bool:
            return any(o["start"] - 0.05 <= (r["start"] + r["end"]) / 2 < o["end"] or
                       abs(o["start"] - r["start"]) < 5 and video_board.same(video_board.norm(o["text"]), video_board.norm(r["text"])) >= 0.7 for o in own)
        rows = sorted([r for r in rows if not gone(r)] + own, key=lambda r: r["start"])
    return rows


def changes(x: ExplainerVideo, rows: list[dict]) -> list[dict]:
    """Kalimat yang tulisannya berbeda dari yang sekarang. Beda tanda baca atau beda cara memotong kalimat tidak dihitung."""
    old = [c for c in x.captions if not c.get("note")]
    out = []
    for r in rows:
        near = [c for c in old if c["end"] > r["start"] - 1 and c["start"] < r["end"] + 1]
        if video_board.norm(r["text"]) in "".join(video_board.norm(c["text"]) for c in near):
            continue
        mid = [c for c in near if r["start"] - 0.3 <= (c["start"] + c["end"]) / 2 < r["end"] + 0.3]
        out.append({"start": r["start"], "before": " ".join(c["text"] for c in mid), "after": r["text"]})
    return out


def merged(x: ExplainerVideo, rows: list[dict], captions: list[dict] | None = None) -> list[dict]:
    """Ucapan diganti, papannya tetap: catatan, gambar, dan pilihan "Tulis di papan" ikut pindah ke kalimat yang sama."""
    from app.services import explainer_video as ev
    new = [dict(r) for r in rows]
    captions = x.captions if captions is None else captions
    for c in captions:
        if c.get("note") or not c.get("role"):
            continue
        def near(r: dict, c: dict = c) -> float:
            return video_board.same(video_board.norm(r["text"]), video_board.norm(c["text"])) + max(0.0, min(r["end"], c["end"]) - max(r["start"], c["start"])) / max(0.1, c["end"] - c["start"])
        best = max((r for r in new if "role" not in r), key=near, default=None)
        if best and near(best) >= 0.5:
            best |= {k: c[k] for k in ("role", "n", "look") if c.get(k) is not None}
    return ev._captions([*new, *(c for c in captions if c.get("note"))], x)


def _use(x: ExplainerVideo, rows: list[dict]) -> None:
    """Pasang di papan sekarang, papan yang masih diusulkan, dan papan sebelum ditulis AI (tombol kembalikan)."""
    for box, slot in (("board_ai", "proposal"), ("board_ai", "before"), ("board_material", "proposal")):
        b = getattr(x, box)
        if b and b.get(slot):
            setattr(x, box, {**b, slot: {**b[slot], "captions": merged(x, rows, b[slot]["captions"])}})
    x.captions = merged(x, rows)


def _put(x: ExplainerVideo, origin: str, lines: list[str], exact: bool, title: str = "", force: bool = False) -> bool:
    """Pasang naskah ini. Video tayang atau yang sudah disimpan admin mendapat usulan. False = bukan naskah video ini."""
    rows = fit(x, lines, exact)
    if rows is None:
        return False
    found = changes(x, rows)
    hold = bool(found) and not force and (x.status == "approved" or x.points == "admin")
    x.spoken = {"from": origin, "exact": exact, "title": title[:200], "score": round(_score(x, lines) * 100), "lines": lines, "at": _now().isoformat(),
                "changed": found, "proposal": rows if hold else None}
    if found and not hold:
        _use(x, rows)
    return True


def fresh(x: ExplainerVideo) -> None:
    """Dipanggil begitu ucapan video selesai didengar. Naskah yang sudah dikenal langsung dipakai lagi."""
    old = x.spoken or {}
    x.spoken = None
    if made(x):
        _put(x, "manabi", of_script(x), True)
    elif old.get("lines"):
        _put(x, old["from"], old["lines"], bool(old.get("exact")), old.get("title") or "")


# ------------------------------------------------------------------ mencari di HeyGen

_cache: dict[str, tuple[float, object]] = {}


def _remember(key: str, get):
    """Daftar dan naskah HeyGen diingat 10 menit, supaya belasan video lama tidak memintanya berulang-ulang."""
    got = _cache.get(key)
    if got is None or time.monotonic() - got[0] > 600:
        got = _cache[key] = (time.monotonic(), get())
    return got[1]


def _name(text: str) -> str:
    return re.sub(r"[\W_]+", "", _FILE.sub("", text).lower())


def find(x: ExplainerVideo) -> tuple[str, list[str]] | None:
    """(judul, naskah) video ini di akun HeyGen. Judulnya sama dengan nama berkas unduhan, dan isinya selalu dicocokkan dengan ucapan."""
    want = _name(x.filename)
    rows = _remember("library", heygen.library)
    named = [r for r in rows if want and _name(r[1]) == want]
    for group, least in ((named, 0.0), ([r for r in rows if r not in named], SURE)):
        best = None
        for vid, title in group:
            lines = split(_remember(vid, lambda vid=vid: heygen.script_of(vid)))
            score = _score(x, lines) if lines else 0
            if score >= least and (best is None or score > best[0]) and fit(x, lines, True):
                best = (score, title, lines)
        if best:
            return best[1], best[2]
    return None


def search(db: Session, x: ExplainerVideo) -> bool:
    if made(x):
        return _put(x, "manabi", of_script(x), True)
    got = find(x)
    if got and _put(x, "heygen", got[1], not x.fixes, got[0]):
        return True
    x.spoken = {"from": None, "tried": (x.spoken or {}).get("tried", 0) + 1, "at": _now().isoformat()}
    return False


def todo(db: Session) -> list[uuid.UUID]:
    """Video lama yang naskahnya belum pernah dicari, atau belum ditemukan. Hasilnya nomor video untuk later()."""
    V = ExplainerVideo
    old = V.spoken["from"].astext.is_(None) & (V.spoken["tried"].as_integer() < TRIES) & (V.spoken["at"].astext < (_now() - AGAIN).isoformat())
    rows = db.scalars(select(V).where(V.status.in_(DONE), V.video_key.is_not(None), or_(V.spoken.is_(None), old)).order_by(V.created_at.desc())
                      .limit(20).with_for_update(skip_locked=True)).all()
    for x in rows:  # ditandai dulu, supaya dua halaman yang terbuka tidak mencarinya bersamaan
        x.spoken = {"from": None, "tried": (x.spoken or {}).get("tried", 0) + 1, "at": _now().isoformat()}
    db.commit()
    return [x.id for x in rows]


def later(vid: uuid.UUID) -> None:
    """Latar belakang. Gagal = teks hasil dengar tetap dipakai seperti sebelumnya."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        if x is None or x.status not in DONE or not x.heard or (x.spoken or {}).get("from"):
            return
        try:
            if not made(x):
                find(x)  # membaca HeyGen bisa lama, jadi dikerjakan sebelum barisnya dikunci. Hasilnya diingat
                db.rollback()
            x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))
            if x and x.status in DONE and not (x.spoken or {}).get("from"):
                search(db, x)
            db.commit()
        except Exception as e:  # noqa: BLE001 - HeyGen mati atau kuncinya kosong tidak boleh menggagalkan video
            db.rollback()
            log.warning("Naskah acuan video %s belum terbaca: %s", vid, e if isinstance(e, heygen.HeyGenError) else type(e).__name__)


# ------------------------------------------------------------------ admin

def _locked(db: Session, vid: uuid.UUID) -> ExplainerVideo:
    x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update())
    if x is None:
        raise _err(404, "not_found", "Video tidak ditemukan")
    if x.status not in DONE or not x.heard:
        raise _err(409, "not_ready", "Ucapan video ini belum selesai didengar")
    return x


def look(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    """Cari naskahnya di HeyGen sekarang."""
    x = _locked(db, vid)
    _cache.clear()
    try:
        ok = search(db, x)
    except heygen.HeyGenError as e:
        raise _err(503, "heygen_unavailable", f"Naskah dari HeyGen belum bisa dibaca: {e}") from e
    if not ok:
        raise _err(404, "script_not_found", "Naskah video ini tidak ada di akun HeyGen. Tempel naskahnya di kotak yang tersedia.")
    return x


def paste(db: Session, user: User, vid: uuid.UUID, text: str) -> ExplainerVideo:
    x = _locked(db, vid)
    lines = split(text)
    score = _score(x, lines) if lines else 0
    if not _put(x, "paste", lines, score >= EXACT and not x.fixes):
        raise _err(422, "script_differs", f"Naskah ini baru {score * 100:.0f}% terdengar di video, jadi belum dipakai. Periksa apakah naskahnya milik video ini.")
    audit.record(db, "explainer_video.spoken", user.id, "explainer_video", str(x.id), meta={"from": "paste"})
    return x


def _accept(db: Session, user: User, x: ExplainerVideo) -> None:
    _use(x, x.spoken["proposal"])
    x.spoken = {**x.spoken, "proposal": None}
    audit.record(db, "explainer_video.spoken", user.id, "explainer_video", str(x.id), meta={"from": x.spoken["from"], "lines": len(x.spoken["changed"])})


def accept(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = _locked(db, vid)
    if not (x.spoken or {}).get("proposal"):
        raise _err(409, "no_proposal", "Tidak ada teks yang perlu dibetulkan di video ini")
    _accept(db, user, x)
    return x


def accept_all(db: Session, user: User) -> int:
    V = ExplainerVideo
    rows = db.scalars(select(V).where(V.status.in_(DONE), V.spoken["proposal"].astext.is_not(None)).with_for_update()).all()
    for x in rows:
        _accept(db, user, x)
    return len(rows)


def out(x: ExplainerVideo) -> SpokenOut:
    s = x.spoken or {}
    return SpokenOut(origin=s.get("from"), exact=bool(s.get("exact")), title=s.get("title") or "", score=s.get("score"), waiting=bool(s.get("proposal")),
                     changed=s.get("changed") or [], lines=[{"lang": lang_of(t, x.lang), "text": t} for t in s.get("lines") or []])
