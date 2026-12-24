"""Poin papan untuk video tanpa berkas materi (docs/79, user 2026-12-23: papan hanya memuat poin penting, berlaku untuk semua video).

Kalimat papan tetap diambil dari ucapan, yang dipilih hanya mana yang ditulis. Pilihan pertama memakai aturan tanpa AI supaya papan
selalu langsung rapi, lalu AI memperbaikinya di latar belakang. Pilihan admin tidak pernah ditimpa. explainer_videos.points:
  None belum dipilih, wait menunggu AI, done selesai, off AI tidak aktif, admin sudah disimpan admin"""
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.ai.board_points import BOARD_POINTS_SYSTEM, BOARD_POINTS_VERSION, BoardPoints, prompt
from app.models import ExplainerVideo, User
from app.services.explainer_frame import CLOSING, OPENING
from app.services.video_board import _CUES, japanese, norm, part_of, same, sentences

log = logging.getLogger("app.board_points")
DONE = ("review", "approved", "rejected")
AGAIN = timedelta(hours=1)   # AI terputus atau tidak aktif: dicoba lagi setelah ini
MAX_POINTS = 14
_SKIP = ("closing", "question", "arrange", "answer")
_FORM = re.compile(r"[＋+]|プラス|接続|\bplus\b|\bditambah\b", re.I)
_WORD = re.compile(r"動詞|名詞|形容詞|普通形|辞書形|[てたないます]形|\bkata (?:kerja|benda|sifat)\b|\bbentuk\b|\bverba?\b|\bnoun\b|\badjective\b", re.I)
_USE = re.compile(r"意味(?:は|です)|とき(?:に|は)?[^。]*使|\bartinya\b|\b(?:di)?(?:gunakan|pakai) (?:untuk|saat|ketika|kalau)\b|\bused (?:to|when|for)\b|\bmeans\b", re.I)
_WHEN = re.compile(r"とき|場面|\b(?:saat|ketika|kalau|kapan)\b|\bused when\b", re.I)
_TALK = re.compile(r"[?？]\s*$|(?:か|かな|よね|ですね)[。]?\s*$|ましょう|皆さん|みなさん|例文|今日の|テーマ|見て(?:ください|みて)|聞いて|\b(?:ayo|mari|coba|sekarang|kita lihat|teman-teman|let's|now)\b", re.I)


def core(heading: str) -> list[str]:
    """Bunyi pola tanpa tanda ～, untuk mengenali contoh kalimat yang memakainya."""
    return [n for t in re.split(r"[\s・/／、（）()～〜~]+", heading) if japanese(t) and len(n := norm(t)) >= 2]


def pick(captions: list[dict], scenes: list[dict], source: dict) -> list[dict]:
    """Pilihan tanpa AI. Lebih baik kurang daripada menulis obrolan."""
    want = core(source["heading"])
    greet = [norm(t) for t in [*sentences(OPENING["ja"]), *sentences(CLOSING["ja"])]]
    out, seen, count = [], set(), 0
    for c in captions:
        c = {k: v for k, v in c.items() if c.get("note") or k not in ("role", "n")}
        out.append(c)
        kind = scenes[part_of(scenes, c)]["kind"] if scenes else "intro"
        text, n = c["text"], norm(c["text"])
        if c.get("note") or kind in _SKIP or n in seen or len(n) < 4 or count >= MAX_POINTS or any(same(g, n) >= 0.8 for g in greet):
            continue
        whole = japanese(text) and not re.search(r"[A-Za-z]{3}", text)
        uses = any(w in n and len(n) > len(w) + 1 for w in want)
        role = None
        if c.get("big"):
            role = "example"
        elif _FORM.search(text) and _WORD.search(text) and not re.search(r"[?？]\s*$", text):
            role = "form"
        elif _USE.search(text) and kind in ("opening", "intro", "pattern") and not re.search(r"[?？]\s*$", text):
            role = "when" if _WHEN.search(text) else "text"
        # Kalimat tanya tetap contoh bila polanya sendiri kalimat tanya (～てもいいですか)
        elif whole and uses and "「" not in text and not re.search(r"皆さん|みなさん|例文|今日の|テーマ|文法|意味|ましょう", text):
            role = "example"
        elif kind in ("points", "summary") and len(norm(_CUES[kind].sub("", text))) >= 9 and not _TALK.search(text):
            role = kind
        if role:
            c["role"] = role
            seen.add(n)
            count += 1
    return out


def from_file(captions: list[dict]) -> bool:
    """Poinnya dari berkas materi (docs/78), jadi tidak dipilih lagi dari ucapan."""
    return any(c.get("role") and c.get("n") is not None for c in captions)


def start(x: ExplainerVideo) -> bool:
    """Pilihan pertama untuk papan ini. True = AI boleh memperbaikinya."""
    if from_file(x.captions):
        x.points = "done"
        return False
    x.captions, x.points = _render(pick(x.captions, x.scenes, x.source), x), "wait"
    return True


def shown(x: ExplainerVideo) -> list[dict]:
    """Kalimat untuk pemutar. Video lama yang belum sempat dipilih langsung memakai aturan yang sama."""
    return pick(x.captions, x.scenes, x.source) if x.points is None and x.captions and not from_file(x.captions) else x.captions


def _render(captions: list[dict], x: ExplainerVideo) -> list[dict]:
    from app.services import explainer_video as ev
    return ev._captions(captions, x)


def todo(db: Session) -> list[uuid.UUID]:
    """Video yang papannya belum dipilih, atau AI-nya terputus. Hasilnya nomor video untuk later()."""
    V, now = ExplainerVideo, datetime.now(UTC)
    rows = db.scalars(select(V).where(V.status.in_(DONE), or_(V.points.is_(None), V.points.in_(("wait", "off")) & (V.updated_at < now - AGAIN)))
                      .limit(20).with_for_update(skip_locked=True)).all()
    out = []
    for x in rows:
        if (x.board_material or {}).get("status") == "reading" or (x.board_ai or {}).get("status") == "wait" or not x.captions:
            continue  # papannya disusun setelah berkasnya terbaca, atau sedang ditulis AI (docs/89)
        x.updated_at = now
        if x.points is not None or start(x):
            out.append(x.id)
    db.commit()
    return out


def later(vid: uuid.UUID) -> None:
    """Latar belakang: AI memilih kalimat papan. Gagal = pilihan tanpa AI tetap dipakai."""
    from app.db.session import SessionLocal
    from app.services.ai_service import _call
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        if x is None or x.status not in DONE or not x.captions:
            return
        if x.points is None:
            if (x.board_material or {}).get("status") == "reading":
                return
            start(x)
            db.commit()
        if x.points not in ("wait", "off"):
            return
        user = db.get(User, x.created_by) if x.created_by else None
        texts = [c["text"] for c in x.captions]
        # Penutup dan soal tidak pernah menjadi poin. Catatan sudah pasti ditulis
        ask = [i for i, c in enumerate(x.captions) if not c.get("note") and x.scenes[part_of(x.scenes, c)]["kind"] not in _SKIP]
        found, state = {}, "off"
        try:
            if user and ask:
                res, _ = _call(db, user, system=BOARD_POINTS_SYSTEM, content=prompt(x.source["heading"], [texts[i] for i in ask]),
                               schema=BoardPoints, prompt_version=BOARD_POINTS_VERSION, purpose="board_points")
                state = "done"
                for p in res.points:
                    if 0 < p.sentence <= len(ask) and len(found) < MAX_POINTS:
                        found.setdefault(ask[p.sentence - 1], p.place)
        except HTTPException as e:
            log.warning("Poin papan video %s tanpa AI: %s", vid, e.detail)
            db.rollback()
        db.commit()
        x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))
        if x is None or x.points not in ("wait", "off") or [c["text"] for c in x.captions] != texts:
            return  # sudah diedit admin atau disusun ulang sementara AI bekerja
        if found:
            seen: set[str] = set()
            caps = []
            for i, c in enumerate(x.captions):
                c = {k: v for k, v in c.items() if c.get("note") or k not in ("role", "n")}
                if i in found and (n := norm(c["text"])) not in seen:
                    seen.add(n)
                    c["role"] = found[i]
                caps.append(c)
            x.captions = _render(caps, x)
        x.points = state
        db.commit()
