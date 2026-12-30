"""AI assistant for smartboard (docs/89, user 2026-12-23): video cukup diunggah, AI menulis papannya dari ucapan Sensei.

Hasilnya baris papan biasa (captions dengan note, role, dan n), jadi pemutar, Smartboard, dan editornya sama dengan papan lain.
Ucapan video tidak diubah. Tiap baris memakai detik kalimat yang membahasnya. ai = "said" bila dibahas di video, "added" bila
ditambahkan AI. Contoh kalimat yang tidak terdengar tidak pernah ditulis. Status ada di explainer_videos.board_ai:
  {id, status: wait|ready|failed, by, at, request, error, skipped, before, proposal, auto}
Video yang sudah tayang, atau yang diedit sementara AI bekerja, tidak berubah sendiri: hasilnya menjadi `proposal`."""
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.ai.board_assistant import BOARD_ASSISTANT_SYSTEM, BOARD_ASSISTANT_VERSION, BoardLine, BoardSheet, prompt
from app.models import ExplainerVideo, User
from app.schemas.explainer_video import SKETCHES, BoardAiOut
from app.services import audit, board_points
from app.services.explainer_service import RETRY_CODES, _clean, _err
from app.services.video_board import japanese, norm, part_of, same

log = logging.getLogger("app.board_assistant")
DONE = ("review", "approved", "rejected")
STALE = timedelta(minutes=10)   # server dimulai ulang saat AI menulis
MAX_LINES = 20
FORMAT = 1                      # format papan yang sama untuk semua video (docs/100). Video di bawah versi ini ditulis ulang satu kali
AGAIN = timedelta(hours=1)      # AI gagal atau mati saat menyamakan video lama: dicoba lagi setelah ini
AT_ONCE = 2                     # video lama yang ditulis ulang bersamaan
# Papan hanya memuat poin penting: paling banyak sebanyak ini tiap bagian
_CAPS = {"meaning": 1, "text": 1, "when": 1, "form": 4, "group": 4, "change": 6, "example": 3, "points": 4}
BLANK = "＿＿＿＿"
SKETCH_SIZE = (110, 88)
# Bila AI tidak memilih gambar yang ada di daftar
_GUESS = (("stop", r"larang|dilarang|jangan|tidak boleh|禁止|ないで|don't|must not"), ("ask", r"izin|meminta|minta|permi|bolehkah|許可|お願い|ask"), ("clock", r"waktu|saat|selama|sebelum|sesudah|ketika|時間|間|とき|while|when"),
          ("talk", r"percakapan|berbicara|mengatakan|会話|話|speak|say"), ("heart", r"perasaan|ingin|suka|気持ち|たい|feel|want"), ("office", r"kerja|kantor|会社|仕事|work"), ("run", r"usaha|berusaha|努力|effort"))
KEEP = ("meaning", "form")
MAX_TEXT = 160
MAX_FILE = 8000
HEARD = 0.6                     # sebagian besar contoh kalimat harus terdengar di sekitar kalimat yang ditunjuk
_SKIP = ("opening", "closing", "question", "arrange", "answer")


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _set(x: ExplainerVideo, **changes) -> None:
    x.board_ai = {**(x.board_ai or {}), **changes}  # JSONB: selalu objek baru supaya tersimpan


def waiting(x: ExplainerVideo) -> bool:
    return bool(x.board_ai) and x.board_ai["status"] == "wait"


def request(x: ExplainerVideo, user: User, text: str = "") -> None:
    """Papan video ini ditulis AI. Video yang belum selesai diproses menunggu ucapannya terbaca."""
    old = x.board_ai or {}
    x.board_ai = {"id": uuid.uuid4().hex, "status": "wait", "by": str(user.id), "at": _now(), "request": _clean(text)[:1000], "error": None,
                  "skipped": [], "before": old.get("before"), "proposal": None}


def _arranged(x: ExplainerVideo) -> bool:
    """Admin sudah menyusun, mewarnai, atau menggambar sendiri di papan ini (docs/98)."""
    return any(c.get("look") for c in x.captions)


def outdated(db: Session, user: User) -> list[uuid.UUID]:
    """Video lama yang papannya belum memakai format yang sama (docs/100), sedikit demi sedikit. Papan yang sudah disusun admin sendiri
    dilewati. Hasilnya nomor video untuk settle()."""
    V, now = ExplainerVideo, datetime.now(UTC)
    a = V.board_ai
    if (db.scalar(select(func.count()).select_from(V).where(a["auto"].as_boolean(), a["status"].astext == "wait", V.status.in_(DONE))) or 0) >= AT_ONCE:
        return []
    rows = db.scalars(select(V).where(V.status.in_(DONE), func.coalesce(V.source["board_format"].as_integer(), 0) < FORMAT, or_(a.is_(None), a["status"].astext != "wait"))
                      .order_by(V.status != "approved", V.created_at.desc()).limit(200).with_for_update(skip_locked=True)).all()
    out = []
    for x in rows:
        old = x.board_ai or {}
        if not _speech(x) or _arranged(x) or (x.board_material or {}).get("status") == "reading" or old.get("proposal"):
            continue
        if old.get("status") == "failed" and datetime.fromisoformat(old["at"]) > now - AGAIN:
            continue
        request(x, user, old.get("request") or "")
        _set(x, auto=True)
        out.append(x.id)
        if len(out) >= AT_ONCE:
            break
    db.commit()
    return out


def land(db: Session) -> None:
    """Video yang belum tayang dan belum pernah disimpan admin tidak perlu usulan: papannya langsung dipasang, supaya tombol setujui
    dan unduh tidak menunggu simpan yang tidak pernah diminta."""
    V = ExplainerVideo
    for x in db.scalars(select(V).where(V.status.in_(("review", "rejected")), V.board_ai["proposal"]["captions"].astext.is_not(None), V.board_material.is_(None),
                                        func.coalesce(V.points, "") != "admin").with_for_update(skip_locked=True)).all():
        x.scenes, x.captions, x.points = x.board_ai["proposal"]["scenes"], x.board_ai["proposal"]["captions"], "done"
        _set(x, proposal=None)
    db.commit()


def again(x: ExplainerVideo) -> None:
    """Video diproses ulang: papannya ditulis lagi dari ucapan yang baru."""
    if x.board_ai:
        _set(x, id=uuid.uuid4().hex, status="wait", at=_now(), error=None, skipped=[], before=None, proposal=None)


def _locked(db: Session, vid: uuid.UUID) -> ExplainerVideo:
    x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))
    if x is None:
        raise _err(404, "not_found", "Video tidak ditemukan")
    return x


def start(db: Session, user: User, vid: uuid.UUID, text: str) -> ExplainerVideo:
    x = _locked(db, vid)
    if x.status not in (*DONE, "processing", "failed"):
        raise _err(409, "not_editable", "Video ini belum ada atau sudah diganti, jadi papannya tidak bisa ditulis AI")
    if waiting(x) and x.status in DONE and not _stale(x):
        raise _err(409, "already_writing", "AI masih menulis papan video ini. Tunggu sebentar.")
    request(x, user, text)
    audit.record(db, "explainer_video.board_ai", user.id, "explainer_video", str(x.id))
    return x


def undo(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    """Papan kembali seperti sebelum ditulis AI. Pada video tayang, usulan AI dibuang."""
    x = _locked(db, vid)
    if not x.board_ai:
        raise _err(404, "not_found", "Papan video ini tidak ditulis AI")
    before = x.board_ai.get("before")
    if before and x.status == "approved" and not x.board_ai["proposal"]:
        raise _err(409, "live", "Video ini sedang tayang. Tarik dulu dari siswa, atau ubah tulisannya langsung.")
    if before and x.status in ("review", "rejected"):
        from app.services import explainer_video as ev
        x.captions, x.points = ev._captions(before["captions"], x), before["points"]
    if x.status == "approved" and before:
        _set(x, proposal=None)
    else:
        x.board_ai = None
    audit.record(db, "explainer_video.board_ai_undo", user.id, "explainer_video", str(x.id))
    return x


def _stale(x: ExplainerVideo) -> bool:
    return datetime.now(UTC) - datetime.fromisoformat(x.board_ai["at"]) > STALE


def todo(db: Session, x: ExplainerVideo) -> bool:
    """True = penulisan yang terputus perlu dijalankan lagi."""
    if not waiting(x) or x.status not in DONE or not _stale(x):
        return False
    _set(x, at=_now())
    db.commit()
    return True


# ------------------------------------------------------------------ menulis papan

def _speech(x: ExplainerVideo) -> list[dict]:
    """Ucapan yang membahas materi. Salam tetap dan pembacaan soal tidak ditawarkan ke AI."""
    said = [c for c in x.captions if not c.get("note")]
    return [c for c in said if not x.scenes or x.scenes[part_of(x.scenes, c)]["kind"] not in _SKIP] or said


def _known(s: dict) -> list[str]:
    """Data materi yang sudah diperiksa. Isi yang ditulis AI sendiri tidak dijadikan acuan."""
    if s.get("ai_written"):
        return []
    rows = [("Arti", s["meaning"]["id"] or s["meaning"]["en"]), ("Rumus", s["formation"]), *((f["label"], f["text"]) for f in s["facts"])]
    return [f"{a}: {b}" for a, b in rows if b][:12]


def _said(line: BoardLine, i: int | None, speech: list[dict], everything: str) -> bool:
    if line.role == "change":  # kedua bentuknya harus terdengar
        parts = [n for t in re.split(r"[→⇒]", line.text) if (n := norm(t))]
        return len(parts) >= 2 and all(p in everything for p in parts)
    if i is None:
        return False
    if line.role == "example":
        near = "".join(norm(c["text"]) for c in speech[max(0, i - 1):i + 3])
        return same(norm(line.text), near) >= HEARD
    return True


def _formula(rows: list[dict], source: dict) -> list[dict]:
    """Rumus selalu tertulis (user 2026-12-24). Bila AI tidak menulisnya, dipakai rumus dari data materi yang sudah diperiksa."""
    if source.get("ai_written") or not source["formation"] or any(r["role"] == "form" for r in rows):
        return rows
    at = next((i for i, r in enumerate(rows) if r["role"] not in ("meaning", "text", "when")), len(rows))
    near = rows[min(at, len(rows) - 1)]
    lines = [t for t in (_clean(t) for t in re.split(r"\s*[\n;；／]\s*", source["formation"])) if t][:_CAPS["form"]]
    new = [{"start": near["start"], "end": near["end"], "text": t[:MAX_TEXT], "note": True, "role": "form", "ai": "added"} for t in lines]
    return [{**r, "n": n} for n, r in enumerate([*rows[:at], *new, *rows[at:]])]


def _quiz(rows: list[dict], heading: str) -> list[dict]:
    """Contoh terakhir yang diucapkan Sensei menjadi soal: bunyi polanya dikosongkan. Kuncinya pasti benar karena diambil dari kalimatnya
    sendiri, jadi tidak ada soal yang dikarang. Kuncinya baru muncul setelah kalimatnya selesai diucapkan."""
    want = sorted({t for t in re.split(r"[\s・/／、（）()～〜~]+", heading) if japanese(t) and len(t) >= 2}, key=len, reverse=True)
    examples = [r for r in rows if r["role"] == "example"]
    last = next((r for r in reversed(examples) if any(w in r["text"] for w in want)), None)
    if len(examples) < 2 or last is None:
        return rows
    word = next(w for w in want if w in last["text"])
    out = []
    for r in rows:
        if r is last:
            out += [{**r, "role": "quiz", "text": r["text"].replace(word, BLANK, 1)}, {**r, "role": "key", "text": word, "start": r["end"], "end": r["end"] + 0.5}]
        else:
            out.append(r)
    return [{**r, "n": n} for n, r in enumerate(out)]


def _sketch(name: str, heading: str, rows: list[dict]) -> list[dict]:
    """Satu gambar kecil di samping judul."""
    text = " ".join([heading, *(r["text"] for r in rows if r["role"] in ("meaning", "text", "when"))])
    kind = name.strip().lower()
    if kind not in SKETCHES:
        kind = next((k for k, words in _GUESS if re.search(words, text, re.I)), "idea")
    w, h = SKETCH_SIZE
    start = min(r["start"] for r in rows)
    return [{"start": start, "end": start + 0.5, "text": "", "note": True, "role": "art", "n": None, "look": None, "art": {"kind": kind, "of": None, "w": w, "h": h, "turn": 0, "strokes": []}}]


def lay(lines: list[BoardLine], speech: list[dict]) -> tuple[list[dict], list[str]]:
    """(baris papan dengan detiknya, contoh yang tidak ditulis karena tidak terdengar)."""
    count: dict[str, int] = {}
    everything = "".join(norm(c["text"]) for c in speech)
    out, skipped, seen = [], [], set()
    for line in lines:
        text = re.sub(r"^\s*(?:[-*•・]|#{1,4})\s+", "", _clean(re.sub(r"\*\*|`", "", line.text)))[:MAX_TEXT]
        n = norm(text)
        if not n or n in seen or len(out) >= MAX_LINES or count.get(line.role, 0) >= _CAPS[line.role]:
            continue
        seen.add(n)
        line = line.model_copy(update={"text": text})
        i = line.sentence - 1 if 0 < line.sentence <= len(speech) else None
        if line.role == "change" and i is None:  # tempatnya dicari dari bentuk yang terdengar
            to = norm(re.split(r"[→⇒]", text)[-1])
            i = next((k for k, c in enumerate(speech) if to and to in norm(c["text"])), None)
        said = _said(line, i, speech, everything)
        if line.role == "example" and not (said and japanese(text)):
            skipped.append(text)
            continue
        count[line.role] = count.get(line.role, 0) + 1
        out.append({"i": i, "said": said, "role": line.role, "text": text})
    # Baris tanpa kalimat sendiri muncul bersama baris yang tertulis tepat di atasnya
    at, rows = 0, []
    for k, r in enumerate(out):
        at = r["i"] if r["i"] is not None else at
        c = speech[at]
        rows.append({"start": c["start"], "end": c["end"], "text": r["text"], "note": True, "role": r["role"], "n": k, "ai": "said" if r["said"] else "added"})
    return rows, skipped


def _ask(db: Session, user: User, x: ExplainerVideo, speech: list[dict]) -> BoardSheet:
    from app.services import board_material
    from app.services.ai_service import _call
    content = prompt(topic=x.source["heading"], known=_known(x.source), file=board_material.text_of(x)[:MAX_FILE],
                     request=x.board_ai["request"], speech=[c["text"] for c in speech])
    for last in (False, True):  # jawaban yang terpotong atau rusak dicoba sekali lagi
        try:
            res, _ = _call(db, user, system=BOARD_ASSISTANT_SYSTEM, content=content, schema=BoardSheet, prompt_version=BOARD_ASSISTANT_VERSION, purpose="board_assistant")
            return res
        except HTTPException as e:
            if last or getattr(e, "ai_code", None) not in RETRY_CODES:
                raise


def later(vid: uuid.UUID) -> None:
    """Latar belakang: AI menulis papan. Gagal = papan lama tetap dipakai dan alasannya ditulis ke admin."""
    from app.db.session import SessionLocal
    from app.services import explainer_video as ev
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        if x is None or not waiting(x) or x.status not in DONE or (x.board_material or {}).get("status") == "reading":
            return  # berkas materi yang masih dibaca ikut menjadi acuan, settle() memanggil lagi setelahnya
        token, captions, speech = x.board_ai["id"], x.captions, _speech(x)
        user = db.get(User, uuid.UUID(x.board_ai["by"]))
        rows, skipped, error = [], [], None
        try:
            if not speech:
                raise _err(409, "no_speech", "Tidak ada ucapan yang terdengar di video ini, jadi AI tidak bisa menulis papannya.")
            if user is None:
                raise _err(409, "no_user", "Akun yang meminta penulisan papan sudah tidak ada. Tekan tombolnya sekali lagi.")
            sheet = _ask(db, user, x, speech)
            rows, skipped = lay(sheet.lines, speech)
            # Papan sama dengan ucapan (docs/217): selain arti dan rumus yang wajib ada, yang tidak diucapkan tidak ditulis
            skipped += [r["text"] for r in rows if r["ai"] == "added" and r["role"] not in KEEP]
            rows = [r for r in rows if r["ai"] == "said" or r["role"] in KEEP]
            if not rows:
                raise _err(502, "ai_empty", "AI tidak menemukan isi yang bisa ditulis di papan. Coba lagi, atau tulis permintaan yang lebih jelas.")
            rows = _quiz(_formula(rows, x.source), x.source["heading"])
            rows += _sketch(sheet.sketch, x.source["heading"], rows)
        except HTTPException as e:
            db.rollback()
            error = e.detail["message"] if isinstance(e.detail, dict) else str(e.detail)
        except Exception as e:  # noqa: BLE001 - status tidak boleh menggantung
            db.rollback()
            log.exception("Papan AI video %s gagal: %s", vid, type(e).__name__)
            error = "AI belum berhasil menulis papan. Coba lagi beberapa saat lagi."
        db.commit()
        try:
            x = _locked(db, vid)
        except HTTPException:
            return  # videonya dihapus
        if not waiting(x) or x.board_ai["id"] != token:
            return  # diminta ulang atau dibatalkan
        if error:
            _set(x, status="failed", error=error[:500])
        else:
            spoken = [{k: v for k, v in c.items() if k not in ("role", "n")} for c in x.captions if not c.get("note")]
            new = ev._captions(spoken + rows, x)
            _set(x, status="ready", error=None, skipped=skipped, before=x.board_ai["before"] or {"captions": x.captions, "points": x.points})
            x.source = {**x.source, "board_format": FORMAT}
            # Papan yang tayang, yang disimpan admin, atau yang disusun dari berkas guru tidak diganti sendiri
            keep = x.board_ai.get("auto") and (x.points == "admin" or x.board_material)
            # Teks ucapan yang dibetulkan (docs/104) atau poin yang dipilih otomatis selagi AI menulis bukan suntingan admin
            if x.status == "approved" or (x.captions != captions and x.points == "admin") or keep:
                _set(x, proposal={"scenes": x.scenes, "captions": new})
            else:
                x.captions, x.points = new, "done"
        db.commit()


def out(x: ExplainerVideo) -> BoardAiOut | None:
    a = x.board_ai
    if not a:
        return None
    lines = [c for c in (a["proposal"] or {"captions": x.captions})["captions"] if c.get("ai")]
    return BoardAiOut(status=a["status"], error=a["error"], request=a["request"], lines=len(lines), added=[c["text"] for c in lines if c["ai"] == "added"],
                      skipped=a["skipped"], proposal=a["proposal"], undo=bool(a["before"]) and (x.status != "approved" or bool(a["proposal"])))


def settle(vid: uuid.UUID) -> None:
    """Setelah tombol ditekan: papan ditulis AI, dan bila gagal poinnya tetap dipilih dari ucapan (docs/79)."""
    later(vid)
    board_points.later(vid)
