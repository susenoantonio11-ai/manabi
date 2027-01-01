"""Membuat video Sensei langsung dari MANABI (docs/82).

    naskah -> suara (klon HeyGen milik admin, atau suara MANABI) -> perkiraan biaya -> [admin menekan Buat video] -> video dasar disiapkan AI Worker
    -> HeyGen menggambar ulang mulutnya -> berkas asli disimpan -> alur video yang sudah ada (latar, papan, tinjauan)

Semuanya tercatat di kolom `gen` milik baris explainer_videos, jadi pekerjaan bisa dilanjutkan setelah server dimulai ulang:
state: idle (masih naskah) | base | submit | wait | fetch | done.

Aturan saldo: tidak ada yang dikirim ke HeyGen sebelum admin menekan tombolnya. Suara klon memakai sedikit saldo saat
tombol Buat suara ditekan, dan potongan yang sudah jadi disimpan supaya tidak dibayar dua kali. Kiriman yang gagal sebelum HeyGen selesai
kembali menjadi naskah beserta alasannya. Hasil yang sudah selesai (sudah ditagih) tidak pernah dibuang: unduhannya dicoba
lagi sampai berhasil, tanpa membuat video baru."""
import hashlib
import io
import json
import logging
import re
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import UTC, datetime, timedelta
from pathlib import Path

import numpy as np
import soundfile as sf
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import script_style, video_script
from app.core.config import get_settings
from app.models import ExplainerVideo, SiteSetting, User
from app.schemas.explainer_video import AvatarOut, AvatarsOut, BaseOut, MakeIn, MakerOut, PriceOut, StyleIn, VoiceOut, VoicesOut, WriteIn
from app.services import audit, board_material, board_script, clone_voice, heygen, lesson_fill, media_service, script_marks, speech, tts, video_board
from app.services.explainer_frame import fixed
from app.services.explainer_service import MAX_SECONDS, _clean, _err, _hash, material_text
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.video_maker")
ACTIVE = ("base", "submit", "wait", "fetch")
LEASE = timedelta(minutes=10)      # satu proses mengerjakan satu video. Diam selama ini = boleh diambil alih
TRACK_STALE = timedelta(minutes=5)
BEAT = 30.0                        # detik antar tanda pembuat suara masih bekerja
TOGETHER = 3                       # potongan suara yang dikerjakan HeyGen bersamaan
MAX_WAIT = timedelta(hours=6)
IDEM_LIFE = timedelta(hours=23)    # HeyGen mengingat Idempotency-Key 24 jam
POLL = 10.0
MIN_BASE = 5.0                     # detik gerak terpendek yang masih enak dilihat bila diulang
PART_GAP, LEAD = 0.55, 0.35
SENTENCE_GAP = 0.25                # jeda antar potongan suara klon
CHUNK = 350                        # huruf per potongan suara
LIMIT = 70                         # detik, batas naskah termasuk salam dan jeda (user 2027-01-01 15:54 WIB, docs/240, dulu 120 di docs/236)
PAUSES = 6                         # jeda setengah detik terbanyak yang dipasang gaya
OPEN = 160                         # huruf terbanyak di kiriman pertama, karena itulah contoh suaranya
WHOLE = 1000                       # huruf per kiriman ElevenLabs: beberapa bagian sekaligus, supaya nadanya menyambung (docs/92)


def _now() -> datetime:
    return datetime.now(UTC)


def _age(g: dict, key: str) -> timedelta:
    return _now() - datetime.fromisoformat(g[key]) if g.get(key) else timedelta.max


def _set(x: ExplainerVideo, **changes) -> dict:
    x.gen = {**(x.gen or {"state": "idle"}), **changes}
    return x.gen


def _lock(db: Session, vid: uuid.UUID) -> ExplainerVideo | None:
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))


def state(x: ExplainerVideo) -> str:
    return (x.gen or {}).get("state", "idle")


def active(x: ExplainerVideo) -> bool:
    return x.status == "processing" and state(x) in ACTIVE


def _draft(db: Session, vid: uuid.UUID, script: bool = True) -> ExplainerVideo:
    x = _lock(db, vid)
    if x is None:
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    if x.status != "draft":
        raise _err(409, "not_editable", "Naskah ini sudah menjadi video")
    if script and repaired(x):
        raise _err(409, "repair_only", "Perbaikan gestur memakai suara dan papan video aslinya, jadi naskahnya tidak diubah di sini.")
    return x


def repaired(x: ExplainerVideo) -> bool:
    """Gerakannya diganti, sedangkan suara dan papannya milik video asal (docs/95)."""
    return bool((x.gen or {}).get("repair")) and not x.fixes


def files(x: ExplainerVideo) -> list[str]:
    g = x.gen or {}
    return [k for k in ((g.get("track") or {}).get("key"), (g.get("sample") or {}).get("key"), g.get("base_key")) if k]


# ------------------------------------------------------------------ naskah

def write(db: Session, user: User, vid: uuid.UUID, body: WriteIn) -> ExplainerVideo:
    """AI menulis naskah per bagian. Naskah yang sudah pernah disimpan guru hanya diganti bila diminta."""
    from app.services.ai_service import _call, ensure_ai
    ensure_ai(db, user)
    x = _draft(db, vid)
    # Naskah dari sebelum fitur ini belum bertanda, jadi dilihat dari pernah tidaknya barisnya diubah
    written = x.gen["written"] if x.gen and "written" in x.gen else x.updated_at - x.created_at > timedelta(seconds=2)
    if written and not body.replace:
        raise _err(409, "script_exists", "Naskah untuk materi ini sudah pernah ditulis. Tekan sekali lagi untuk menggantinya.")
    if board_material.reading(x):
        raise _err(409, "material_reading", "Berkas materi masih dibaca. Coba lagi sebentar lagi.")
    file = board_material.text_of(x)
    s, lang, before = x.source, x.lang, x.script
    key = x.target_key
    db.commit()  # AI bisa lama, baris jangan dikunci
    kept = s
    if not file:  # materi yang baru berupa judul dilengkapi AI dulu
        s, kept = lesson_fill.complete(db, user, key, s, body.request)
        db.commit()
    # Salam tetap dan jeda ikut dihitung, supaya seluruh videonya tidak melewati batas
    room = max(20, min(body.seconds, LIMIT) - sum(speech.seconds(fixed(k)["say"]["ja"], "ja") for k in ("opening", "closing")) - PAUSES * 0.5)
    # Ucapan dan papan memakai daftar yang sama (docs/217). Berkas materi guru adalah papannya sendiri
    board = [] if file else board_script.room(board_script.rows(s, lang, True), lang, room)
    ask, long, tail = video_script.prompt(material_text(s), file, body.request.strip(), board_script.numbered(board)), 0.0, ""
    for _again in (False, True):
        res, _ = _call(db, user, system=video_script.system(lang, int(room)), content=ask + tail,
                       schema=video_script.VideoScript, prompt_version=video_script.VIDEO_SCRIPT_VERSION, purpose="video_script")
        long = sum(speech.seconds(p.text, lang) for p in res.parts)
        lost = board_script.unsaid(board, " ".join(p.text for p in res.parts))
        tail = (video_script.shorter(long, room) if long > room else "") + (board_script.again([r["text"] for r in lost]) if lost else "")
        if not tail:
            break
    parts = []
    for p in res.parts:
        pool = {"question": s["questions"], "answer": s["questions"], "example": s["examples"]}.get(p.kind)
        if p.kind in ("question", "answer") and not (p.ref and p.ref <= len(pool)):
            continue  # papan soal hanya untuk soal yang benar-benar ada di Question Bank
        ref = p.ref if pool is not None and p.ref and p.ref <= max(len(pool), 9) else None
        if text := _clean(p.text)[:3000]:
            parts.append({"kind": p.kind, "ref": ref, "focus_option": s["questions"][ref - 1]["answer"] if p.kind == "answer" else None, "order": [], "text": text})
    if parts:
        parts = _fit(board_script.trim(board_script.fill(parts, board, lang, s["examples"]), board, lang, room), lang, room)
    if not parts:
        raise _err(502, "ai_empty", "AI tidak menghasilkan naskah. Coba lagi.")
    x = _draft(db, vid)
    if x.script != before:
        raise _err(409, "script_changed", "Naskahnya diubah saat AI menulis, jadi hasil AI tidak dipakai. Coba lagi.")

    def greet(kind: str) -> dict:
        return {"kind": kind, "ref": None, "focus_option": None, "order": [], "text": fixed(kind)["say"]["ja"]}
    if s.get("ai_written"):
        x.source, x.source_hash = s, _hash(kept)
    x.script = [greet("opening"), *parts, greet("closing")]
    _set(x, written=True, error=None, style=None, sheet=False)  # naskah baru belum bertag, jadi gaya lama tidak lagi terpasang
    audit.record(db, "explainer_video.script_ai", user.id, "explainer_video", str(x.id))
    return x


def _fit(parts: list[dict], lang: str, room: float) -> list[dict]:
    """Naskah AI yang masih terlalu panjang diringkas tanpa memotong kalimat: bagian yang paling bisa ditinggalkan dilepas dulu."""
    def over() -> bool:
        return sum(speech.seconds(p["text"], lang) for p in parts) > room
    parts = list(parts)
    for kinds in (("points",), ("compare",), ("question", "answer"), ("example",)):
        for ref in reversed(list(dict.fromkeys(p["ref"] for p in parts if p["kind"] in kinds))):  # soal dilepas bersama jawabannya
            if over() and (kinds != ("example",) or sum(p["kind"] == "example" for p in parts) > 1):  # satu contoh selalu disisakan
                parts = [p for p in parts if p["kind"] not in kinds or p["ref"] != ref]
    while over():
        p = max(parts, key=lambda p: len(video_board.sentences(p["text"])))
        lines = video_board.sentences(p["text"])
        if len(lines) < 2:
            break
        p["text"] = _clean(" ".join(lines[:-1]))
    return parts


def unsaid(x: ExplainerVideo) -> list[str]:
    """Tulisan papan yang belum diucapkan di naskah ini. Baris itu juga tidak akan ditulis di papan videonya."""
    if x.status != "draft" or x.board_material or repaired(x) or not any(p["text"].strip() for p in x.script):
        return []
    return [r["text"] for r in board_script.unsaid(board_script.rows(x.source, x.lang, True), " ".join(p["text"] for p in x.script))]


def script(x: ExplainerVideo) -> list[dict]:
    from app.services.explainer_video import _greeted
    return _greeted(x.script)


def _same(voice: str | None) -> bool:
    return bool(voice) and voice.endswith(clone_voice.SAME)


def strong(x: ExplainerVideo) -> bool:
    """Nadanya dibuat kuat: gaya berkekuatan Kuat, atau tag yang dipasang sendiri tanpa gaya."""
    s = (x.gen or {}).get("style")
    return (not s or s["style"] == "none" or s["intensity"] == "strong") and any(k == "tone" for p in script(x) for k, _ in script_marks.split(p.get("rich") or p["text"]))


def fingerprint(x: ExplainerVideo, voice: str | None) -> str:
    """voice kosong = suara MANABI."""
    says = (x.gen or {}).get("says") or []
    texts = [script_marks.respell(p.get("rich") or p["text"], says) for p in script(x)]
    if not voice:  # suara MANABI tidak mengenal nada
        texts = [script_marks.strip(t, "tone") for t in texts]
    how = [clone_voice.CLONE, voice, *([script_marks.STRONG_HEYGEN] if strong(x) else []), *([WHOLE] if _same(voice) else [])] if voice else []
    return hashlib.sha256(json.dumps([speech.VERSION, x.lang, texts, *how], ensure_ascii=False).encode()).hexdigest()


def style(db: Session, user: User, vid: uuid.UUID, body: StyleIn) -> ExplainerVideo:
    """Beri tag sesuai gaya yang dipilih. Kalimat dan jeda buatan guru tidak pernah berubah."""
    x = _draft(db, vid)
    before = x.script
    rows: list[list] = []       # potongan tiap bagian: ["say", kalimat] atau ["pause", detik]
    for p in script(x):
        row = []
        for kind, v in script_marks.split(p.get("rich") or p["text"]):
            row += [["say", t] for t in video_board.sentences(v) or [v]] if kind == "say" else [["pause", v]] if kind == "pause" else []
        rows.append(row)
    said = [(row, i) for row in rows for i, (kind, _) in enumerate(row) if kind == "say"]
    marks: dict[int, script_style.StyleLine] = {}
    if body.style == "custom" and not body.custom.strip():
        raise _err(422, "style_required", "Tulis dulu gaya yang diinginkan.")
    if body.style != "none" and said:
        from app.services.ai_service import _call, ensure_ai
        ensure_ai(db, user)
        db.commit()  # AI bisa lama, baris jangan dikunci
        res, _ = _call(db, user, system=script_style.system(body.style, body.intensity, body.gestures, body.custom), content=script_style.prompt([row[i][1] for row, i in said]),
                       schema=script_style.ScriptStyle, prompt_version=script_style.SCRIPT_STYLE_VERSION, purpose="script_style")
        marks = {m.n: m for m in res.lines}
        if not marks:
            raise _err(502, "ai_empty", "AI tidak memilih tag. Coba lagi.")
        x = _draft(db, vid)
        if x.script != before:
            raise _err(409, "script_changed", "Naskahnya diubah saat AI bekerja, jadi hasilnya tidak dipakai. Coba lagi.")
    paused = any(kind == "pause" for row in rows for kind, _ in row)  # jeda yang sudah diatur tidak ditambah lagi
    n, parts, last, pauses = 0, [], None, 0
    for p, row in zip(script(x), rows, strict=True):
        items: list[tuple[str, str]] = []
        for kind, v in row:
            if kind == "pause":
                items.append((kind, v))
                continue
            n += 1
            m = marks.get(n)
            if m and m.tone:
                items.append(("tone", m.tone))
            if m and m.gesture and body.gestures:
                items.append(("gesture", m.gesture))
            items.append(("say", v))
            if m and m.pause and not paused and pauses < PAUSES:
                pauses += 1
                items.append(("pause", "0.5"))
                last = (len(parts), len(items) - 1)
        rich = script_marks.write(items)
        parts.append({**{k: v for k, v in p.items() if k != "rich"}, **({"rich": rich} if any(k != "say" for k, _ in items) else {})})
    if last and last[0] == len(parts) - 1 and parts[-1].get("rich", "").endswith("]"):
        parts[-1]["rich"] = re.sub(r"\s*\[pause 0\.5s\]$", "", parts[-1]["rich"])  # akhir video tidak perlu jeda
    x.script = parts
    _set(x, style=body.model_dump())
    audit.record(db, "explainer_video.style", user.id, "explainer_video", str(x.id), meta={"style": body.style})
    return x


# ------------------------------------------------------------------ suara

def _voice_lang(text: str, lang: str) -> str:
    """Kalimat campuran dibacakan dua mesin suara, kalimat yang seluruhnya Jepang selalu suara Jepang."""
    from app.services.explainer_video import voice_lang
    if not re.search(r"[A-Za-zÀ-ÿ]", text):
        return "ja"
    return voice_lang(text, lang) if lang == "ja" else lang


def pieces(text: str) -> list[str]:
    """Kalimat digabung sampai CHUNK huruf: mesin suara punya batas panjang, dan yang sudah jadi tidak dibuat ulang."""
    out: list[str] = []
    for s in video_board.sentences(text) or [text]:
        for part in [s[i:i + CHUNK * 3] for i in range(0, len(s), CHUNK * 3)]:
            if out and len(out[-1]) + len(part) <= CHUNK:
                out[-1] += part if video_board.japanese(part[:1]) else f" {part}"
            else:
                out.append(part)
    return out


def _lines(x: ExplainerVideo) -> list[str]:
    """Naskah tiap bagian untuk ElevenLabs, ditulis seperti di video HeyGen milik user: tag nada pendek dan jeda di dalam naskah."""
    says, loud, out = (x.gen or {}).get("says") or [], strong(x), []
    for p in script(x):
        text = ""
        for kind, v in script_marks.split(p.get("rich") or p["text"]):
            if kind == "gesture":
                continue
            bit = script_marks.respell(v, says) if kind == "say" else f"[{v}]" if kind == "tone" else f'<break time="{float(v):g}s"/>'
            text = script_marks._join(text, bit)
        out.append(script_marks.again(text) if loud else text)
    return out


def _spoken(text: str) -> bool:
    return bool(script_marks.plain(re.sub(r"<[^>]*>", "", text)))


def one_script(x: ExplainerVideo) -> str:
    """Seluruh naskah dalam satu kiriman, untuk video yang dibuat HeyGen dalam satu proses (docs/97)."""
    return "\n\n".join(clone_voice.clone_text(t) for t in _lines(x) if _spoken(t))


def _whole(x: ExplainerVideo) -> list[str]:
    """Beberapa bagian dibacakan sekaligus. Salam pembuka sendiri, karena itulah contoh suaranya."""
    out: list[str] = []
    for n, text in enumerate(_lines(x)):
        rows = [text]
        if len(text) > (WHOLE if n else OPEN):  # dipotong di akhir kalimat
            rows = [""]
            for s in video_board.sentences(re.sub(r"(?<=\d)\.(?=\ds\"/>)", "\0", text)):  # titik di dalam tag jeda bukan akhir kalimat
                s = s.replace("\0", ".")
                if rows[-1] and len(rows[-1]) + len(s) > (OPEN if n == 0 and len(rows) == 1 else WHOLE):
                    rows.append("")
                rows[-1] = script_marks._join(rows[-1], s)
        for i, row in enumerate(r for r in rows if _spoken(r)):
            if len(out) > 1 and i == 0 and len(out[-1]) + len(row) < WHOLE:
                out[-1] += f"\n\n{row}"
            else:
                out.append(row)
    return out


def takes(x: ExplainerVideo, voice: str | None) -> list[list[tuple[str, str]]]:
    """Tiap bagian menjadi potongan suara: (say, kalimat siap ucap), (pause, detik), atau (gesture, nama)."""
    if _same(voice):
        return [[("say", text)] for text in _whole(x)]
    says, out, clone = (x.gen or {}).get("says") or [], [], bool(voice)
    table = script_marks.STRONG_HEYGEN if voice and strong(x) else {}
    for p in script(x):
        row: list[tuple[str, str]] = []
        tone = None
        said = ""

        def flush() -> None:
            nonlocal tone, said
            for piece in pieces(said) if said else []:
                if clone and tone and not piece.startswith("["):
                    piece = f"[{tone}] {piece}"  # nada diteruskan ke potongan berikutnya
                row.append(("say", piece))
                if found := re.findall(r"\[([a-z]+)\]", piece):
                    tone = found[-1]
            said = ""
        items = script_marks.split(p.get("rich") or p["text"])
        for i, (kind, v) in enumerate(items):
            if kind == "say":
                said = script_marks._join(said, script_marks.respell(v, says))
            elif kind == "tone":  # dua nada berdampingan: yang terakhir dipakai, HeyGen meminta satu tag di satu tempat
                if clone and next((k for k, _ in items[i + 1:] if k in ("say", "tone")), None) == "say":
                    said = f"{said} [{v}]".strip()
            else:
                carry = re.search(r"\s*(\[[a-z]+\])$", said)  # nada tepat sebelum gestur milik kalimat sesudahnya
                said = said[:carry.start()] if carry else said
                flush()
                row.append((kind, v))
                said = carry[1] if carry else ""
        flush()
        out.append([(kind, script_marks.direct(v, table)) if kind == "say" else (kind, v) for kind, v in row])
    return out


def voices() -> VoicesOut:
    """Suara yang bisa dipilih. Suara klon di akun HeyGen dibaca langsung, jadi admin tidak menyalin Voice ID."""
    if not heygen.configured():
        return VoicesOut(items=[], note="Kunci API HeyGen belum diisi, jadi hanya suara MANABI yang bisa dipakai.")
    try:
        found = heygen.voices()
    except heygen.HeyGenError as e:
        return VoicesOut(items=[], note=f"Suara dari HeyGen tidak bisa dibaca: {e}")
    return VoicesOut(items=[VoiceOut(id=v.id + end, name=v.name, preview=v.preview, same=bool(end)) for v in found for end in (clone_voice.SAME, "")], minute=_minute(),
                     char_price=heygen.VOICE_PRICE, note=None if found else "Belum ada suara di My Voices akun HeyGen ini.")


MINUTE = "suara_heygen_per_menit"


def _minute() -> dict | None:
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        row = db.get(SiteSetting, MINUTE)
        return json.loads(row.value) if row else None


def _voice_name(voice: str) -> str:
    try:
        name = next((v.name for v in heygen.voices() if v.id == voice.removesuffix(clone_voice.SAME)), None)
    except heygen.HeyGenError as e:
        raise _err(503, "heygen_voice", str(e)) from e
    if name is None:
        raise _err(422, "heygen_voice", "Suara ini sudah tidak ada di akun HeyGen. Pilih suara lain.")
    return name


def _sample_text(x: ExplainerVideo, voice: str) -> str | None:
    """Salam pembuka: pendek, dan bisa langsung dibandingkan dengan salam di video HeyGen yang lama."""
    return next((v for row in takes(x, voice) for kind, v in row if kind == "say"), None)


def start_sample(db: Session, vid: uuid.UUID, voice: str) -> ExplainerVideo:
    """Contoh suara: kalimat pertama naskah ini, dibuat dengan mesin yang sama dengan video HeyGen. Dipakai lagi saat seluruh suara dibuat."""
    x = _draft(db, vid)
    if not voice.endswith(clone_voice.SAME):
        raise _err(422, "heygen_voice", "Contoh hanya untuk suara yang sama dengan video HeyGen.")
    _voice_name(voice)
    s = (x.gen or {}).get("sample") or {}
    if s.get("state") == "making" and _age(s, "at") < TRACK_STALE:
        return x
    text = _sample_text(x, voice)
    if not text:
        raise _err(422, "empty_parts", "Naskahnya masih kosong.")
    _set(x, sample={"id": uuid.uuid4().hex, "state": "making", "voice": voice, "text": text, "at": _now().isoformat(), "key": None, "error": None, "cost": None})
    db.commit()
    if s.get("key"):
        _remove(s["key"])
    return x


def make_sample(vid: uuid.UUID) -> None:
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        s = (x.gen or {}).get("sample") if x else None
        if not s or s["state"] != "making":
            return
        db.commit()
        stop = threading.Event()
        threading.Thread(target=_alive, args=(vid, s["id"], stop, "sample"), daemon=True).start()
        done: dict = {}
        try:
            before = _purse()
            a = speech._decode(clone_voice.say_same(s["voice"].removesuffix(clone_voice.SAME), s["text"]))
            seconds = len(a) / speech.RATE
            buf = io.BytesIO()
            sf.write(buf, speech._tidy(a), speech.RATE, format="MP3", subtype="MPEG_LAYER_III")
            key = f"explainer-videos/{vid}/contoh-{s['id']}.mp3"
            get_storage().put_at(key, buf.getvalue(), "audio/mpeg")
            done = {"state": "ready", "key": key, "cost": _spent(db, before, seconds)}
        except (heygen.HeyGenError, StorageError) as e:
            done = {"state": "failed", "error": str(e)[:300]}
        except Exception as e:  # noqa: BLE001 - status tidak boleh menggantung
            log.exception("Contoh suara %s gagal: %s", vid, type(e).__name__)
            done = {"state": "failed", "error": "Contoh suara gagal dibuat. Coba lagi."}
        finally:
            stop.set()
        x = _lock(db, vid)
        now = (x.gen or {}).get("sample") if x else None
        if now and now["id"] == s["id"]:
            _set(x, sample={**now, **done})
        db.commit()


def _purse() -> tuple[float, str] | None:
    try:
        return heygen.wallet()
    except heygen.HeyGenError:  # kunci tanpa izin membaca saldo tetap bisa membuat suara
        return None


def _spent(db: Session, before: tuple[float, str] | None, seconds: float) -> dict | None:
    """Biaya nyata dari selisih saldo. HeyGen tidak menulis harga cara ini, jadi diukur dari contoh pertama."""
    for _ in range(4):
        after = _purse()
        if not before or not after or before[1] != after[1]:
            return None
        if (cost := round(before[0] - after[0], 4)) > 0:
            row = db.get(SiteSetting, MINUTE) or SiteSetting(key=MINUTE)
            row.value = json.dumps({"cost": round(cost / seconds * 60, 4), "unit": after[1]})
            db.add(row)
            db.commit()
            return {"cost": cost, "unit": after[1]}
        time.sleep(3)  # tagihannya bisa sedikit terlambat
    return None


def sample(x: ExplainerVideo) -> dict | None:
    s = (x.gen or {}).get("sample")
    if s and s["state"] == "making" and _age(s, "at") > TRACK_STALE:
        return {**s, "state": "failed", "error": "Pembuatan contoh terhenti. Tekan lagi, yang sudah dikirim tidak dibayar lagi."}
    if s and x.status == "draft":  # contoh dari sebelum gaya atau naskah diganti
        return {**s, "old": s["text"] != _sample_text(x, s["voice"])}
    return s


def _filled(x: ExplainerVideo) -> None:
    empty = sum(not p["text"].strip() for p in x.script)
    if empty:
        raise _err(422, "empty_parts", f"{empty} bagian naskah masih kosong. Isi atau hapus dulu.")
    if len(x.script) < (1 if (x.gen or {}).get("sheet") else 3):
        raise _err(422, "empty_parts", "Naskahnya belum berisi pelajaran. Tulis dulu bagian di antara salam pembuka dan penutup.")


def start_track(db: Session, user: User, vid: uuid.UUID, voice: str | None) -> ExplainerVideo:
    """Buat suara seluruh naskah. voice = Voice ID dari My Voices HeyGen, kosong = suara MANABI tanpa saldo."""
    x = _draft(db, vid)
    _filled(x)
    name = _voice_name(voice) if voice else None
    mark = fingerprint(x, voice)
    t = (x.gen or {}).get("track") or {}
    if not t.get("own") and t.get("hash") == mark and (t["state"] == "ready" or (t["state"] == "making" and _age(t, "at") < TRACK_STALE)):
        return x
    todo = [v for row in takes(x, voice) for kind, v in row if kind == "say"]
    need = {_voice_lang(p, x.lang) for p in todo}
    if not voice and (missing := need - set(speech.languages())):
        raise _err(503, "tts_unavailable", f"Suara server untuk bahasa {', '.join(sorted(missing))} sedang tidak aktif. Coba lagi beberapa menit lagi.")
    old = t.get("key")
    _set(x, error=None, track={"id": uuid.uuid4().hex, "state": "making", "hash": mark, "voice": voice, "voice_name": name, "at": _now().isoformat(), "done": 0,
                               "total": len(todo), "key": None, "seconds": None, "error": None})
    db.commit()
    if old:
        _remove(old)
    return x


def own_track(db: Session, user: User, vid: uuid.UUID, data: bytes) -> ExplainerVideo:
    """Suara yang direkam atau diunggah sendiri. Naskahnya boleh kosong: papan disusun dari ucapannya setelah video selesai."""
    try:
        a = speech._decode(data)
    except Exception as e:  # noqa: BLE001 - pustaka audio melempar bermacam-macam kesalahan
        raise _err(422, "audio_invalid", "Berkas suara ini tidak bisa dibaca. Coba MP3 atau WAV.") from e
    seconds = len(a) / speech.RATE
    if seconds < 2 or not len(a) or float(np.abs(a).max()) < 0.01:
        raise _err(422, "audio_empty", "Suaranya terlalu pendek atau hening. Periksa mikrofonnya, lalu rekam lagi.")
    if seconds > MAX_SECONDS:
        raise _err(422, "audio_long", f"Suaranya {seconds / 60:.1f} menit, paling lama {MAX_SECONDS // 60} menit.")
    x = _draft(db, vid)
    old = ((x.gen or {}).get("track") or {}).get("key")
    buf = io.BytesIO()
    sf.write(buf, (np.clip(a, -1, 1) * 32767).astype(np.int16), speech.RATE, format="MP3", subtype="MPEG_LAYER_III")
    tid = uuid.uuid4().hex
    key = f"explainer-videos/{vid}/suara-{tid}.mp3"
    try:
        get_storage().put_at(key, buf.getvalue(), "audio/mpeg")
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Suaranya belum bisa disimpan. Coba lagi.") from e
    _set(x, error=None, track={"id": tid, "state": "ready", "hash": "", "own": True, "voice": None, "voice_name": None, "at": _now().isoformat(), "done": 1, "total": 1,
                               "key": key, "seconds": round(seconds, 2), "error": None})
    audit.record(db, "explainer_video.own_voice", user.id, "explainer_video", str(x.id))
    db.commit()
    if old:
        _remove(old)
    return x


def repair(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    """Siapkan versi baru dari video yang gestur tangannya kaku (docs/95): suara, ucapan, dan papannya sama persis, gerakannya dipilih admin
    dari video yang bagus. Belum memakai saldo, dan video asalnya tidak disentuh."""
    p = db.get(ExplainerVideo, vid)
    if p is None:
        raise _err(404, "not_found", "Video tidak ditemukan")
    if p.status not in ("review", "approved", "rejected") or not p.video_key:
        raise _err(409, "not_editable", "Video ini belum siap diperbaiki")
    V = ExplainerVideo
    old = db.scalar(select(V).where(V.status == "draft", V.gen["repair"]["from"].astext == str(vid)).order_by(V.created_at.desc()).limit(1))
    if old and (old.scenes, old.captions) == (p.scenes, p.captions):
        return old
    kept = {k: getattr(p, k) for k in ("target_key", "title", "lang", "source", "source_hash", "script", "scenes", "captions", "heard")}
    points, credit = p.points if p.points in ("done", "admin") else None, voice_credit(p)
    key, backend = p.video_key, p.storage_backend  # suara di hasil olahan sudah memuat perbaikan kalimatnya
    db.commit()  # unduhannya bisa lama
    with tempfile.TemporaryDirectory() as tmp:
        try:
            sound = clone_voice.sound_of(get_storage(backend).download_to(key, Path(tmp) / "video.mp4"))
        except StorageError as e:
            raise _err(503, "storage_unavailable", "Videonya belum bisa dibaca dari penyimpanan. Coba lagi.") from e
        except Exception as e:  # noqa: BLE001 - pustaka video melempar bermacam-macam kesalahan
            raise _err(422, "audio_invalid", "Suara di video ini tidak bisa diambil") from e
    a, rate = sf.read(io.BytesIO(sound), dtype="float32")
    seconds = len(a) / rate
    if seconds < 2 or float(np.abs(a).max()) < 0.01:
        raise _err(422, "audio_empty", "Video ini tidak bersuara, jadi gerak mulutnya tidak bisa dibuat")
    new, tid = uuid.uuid4(), uuid.uuid4().hex
    path = f"explainer-videos/{new}/suara-{tid}.mp3"
    buf = io.BytesIO()
    sf.write(buf, a, rate, format="MP3", subtype="MPEG_LAYER_III")
    try:
        get_storage().put_at(path, buf.getvalue(), "audio/mpeg")
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Suaranya belum bisa disimpan. Coba lagi.") from e
    x = V(id=new, parent_id=vid, status="draft", filename="", size_bytes=0, mime_type="", storage_backend="", points=points, created_by=user.id, **kept,
          spoken={"from": "parent", **(p.spoken or {}), "proposal": None},
          gen={"state": "idle", "written": True, "repair": {"from": str(vid), "credit": credit},
               "track": {"id": tid, "state": "ready", "hash": "", "own": True, "voice": None, "voice_name": None, "at": _now().isoformat(), "done": 1, "total": 1,
                         "key": path, "seconds": round(seconds, 2), "error": None}})
    db.add(x)
    db.flush()
    audit.record(db, "explainer_video.repair", user.id, "explainer_video", str(new), meta={"from": str(vid)})
    db.commit()
    if old and state(old) == "idle":  # disiapkan sebelum papan video asalnya diubah
        temp = files(old)
        db.delete(old)
        db.commit()
        _remove(*temp)
    return x


def _all_same(voice: str, texts: list[str], step) -> dict[str, bytes] | None:
    """Beberapa potongan dikerjakan HeyGen bersamaan. step(jumlah) mengembalikan False bila naskahnya sudah diganti."""
    pool, out = ThreadPoolExecutor(TOGETHER), {}
    try:
        jobs = {pool.submit(clone_voice.say_same, voice, t): t for t in dict.fromkeys(texts)}
        for job in as_completed(jobs):
            out[jobs[job]] = job.result()
            if not step(sum(t in out for t in texts)):
                return None
        return out
    finally:
        pool.shutdown(wait=False, cancel_futures=True)  # yang sudah dikirim tetap disimpan


def _alive(vid: uuid.UUID, tid: str, stop: threading.Event, what: str = "track") -> None:
    """Tanda bahwa pembuat suara masih bekerja, supaya satu potongan yang lama tidak disangka gagal."""
    from app.db.session import SessionLocal
    while not stop.wait(BEAT):
        try:
            with SessionLocal() as db:
                x = _lock(db, vid)
                now = (x.gen or {}).get(what) if x else None
                if not now or now["id"] != tid or now["state"] != "making":
                    return
                _set(x, **{what: {**now, "at": _now().isoformat()}})
                db.commit()
        except Exception as e:  # noqa: BLE001 - tanda berikutnya dicoba lagi
            log.warning("Tanda pembuat suara gagal ditulis: %s", type(e).__name__)


def make_track(vid: uuid.UUID) -> None:
    """Latar belakang: satu berkas suara untuk seluruh naskah."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        t = (x.gen or {}).get("track") if x else None
        if not t or t["state"] != "making":
            return
        todo, lang = takes(x, t.get("voice")), x.lang
        db.commit()

        def note(**changes) -> bool:
            y = _lock(db, vid)
            now = (y.gen or {}).get("track") if y else None
            if not now or now["id"] != t["id"]:
                db.commit()
                return False  # naskahnya sudah diganti
            _set(y, track={**now, "at": _now().isoformat(), **changes})
            db.commit()
            return True

        stop = threading.Event()
        threading.Thread(target=_alive, args=(vid, t["id"], stop), daemon=True).start()
        try:
            wave = [np.zeros(int(speech.RATE * LEAD), np.int16)]
            n, engine, moves, same = 0, None, [], None
            if (t.get("voice") or "").endswith(clone_voice.SAME):
                same = _all_same(t["voice"].removesuffix(clone_voice.SAME), [v for part in todo for kind, v in part if kind == "say"], lambda k: note(done=k))
                if same is None:
                    return
            for part in todo:
                for kind, text in part:
                    if kind == "pause":
                        wave.append(np.zeros(int(speech.RATE * float(text)), np.int16))
                        continue
                    if kind == "gesture":
                        moves.append([round(sum(map(len, wave)) / speech.RATE, 1), text])
                        continue
                    if t.get("voice"):
                        raw, engine = (same[text], None) if same else clone_voice.say(t["voice"], text, lang, engine)
                        a = np.concatenate([speech._tidy(speech._decode(raw)), np.zeros(int(speech.RATE * SENTENCE_GAP), np.float32)])
                    else:
                        a = speech._decode(speech.render(text, _voice_lang(text, lang)))
                    wave.append((np.clip(a, -1, 1) * 32767).astype(np.int16))
                    n += 1
                    if not same and not note(done=n):
                        return
                wave.append(np.zeros(int(speech.RATE * PART_GAP), np.int16))
            sound = np.concatenate(wave)
            seconds = len(sound) / speech.RATE
            if seconds > MAX_SECONDS:
                raise ValueError(f"Suaranya {seconds / 60:.1f} menit, paling lama {MAX_SECONDS // 60} menit. Pendekkan naskahnya.")
            buf = io.BytesIO()
            sf.write(buf, sound, speech.RATE, format="MP3", subtype="MPEG_LAYER_III")
            key = f"explainer-videos/{vid}/suara-{t['id']}.mp3"
            get_storage().put_at(key, buf.getvalue(), "audio/mpeg")
        except (tts.TTSUnavailable, ValueError, StorageError, heygen.HeyGenError) as e:
            note(state="failed", error=str(e)[:300])
            return
        except Exception as e:  # noqa: BLE001 - status tidak boleh menggantung
            log.exception("Suara video %s gagal: %s", vid, type(e).__name__)
            note(state="failed", error="Suara gagal dibuat. Coba lagi.")
            return
        finally:
            stop.set()
        if not note(state="ready", key=key, seconds=round(seconds, 2), gestures=moves):
            _remove(key)


def track(x: ExplainerVideo) -> dict | None:
    """Suara untuk naskah yang tersimpan sekarang. Naskah berubah = suaranya harus dibuat lagi."""
    t = (x.gen or {}).get("track")
    if not t or (x.status == "draft" and not t.get("own") and t["hash"] != fingerprint(x, t.get("voice"))):
        return None
    if t["state"] == "making" and _age(t, "at") > TRACK_STALE:
        return {**t, "state": "failed", "error": "Pembuatan suara terhenti. Tekan Buat suara lagi, yang sudah jadi tidak diulang."}
    return t


# ------------------------------------------------------------------ video dasar dan biaya

def _base_query():
    V = ExplainerVideo
    return select(V).where(V.original_key.is_not(None), V.parent_id.is_(None), V.fixes == [], V.gen.is_(None), V.duration >= MIN_BASE,
                           V.status.in_(("review", "approved", "rejected", "archived")), V.storage_backend == get_settings().resolved_storage_backend)


def _own_moves(db: Session, x: ExplainerVideo) -> set[uuid.UUID]:
    """Video yang gerakannya sama dengan video yang sedang diperbaiki gesturnya: video asalnya, induknya, dan video dasar yang dulu dipakai.
    Mengambil gerakan dari sini tidak mengubah apa pun (laporan user 2026-12-24)."""
    out: set[uuid.UUID] = set()
    at = x.parent_id if repaired(x) else None
    while at and at not in out and (p := db.get(ExplainerVideo, at)):
        out.add(at)
        if base := (p.gen or {}).get("base"):
            out.add(uuid.UUID(base["id"]))
        if p.size_bytes:  # berkas yang sama diunggah dua kali
            out |= set(db.scalars(select(ExplainerVideo.id).where(ExplainerVideo.size_bytes == p.size_bytes, ExplainerVideo.duration == p.duration)))
        at = p.parent_id
    return out


SAME_MOVES = "Video dasar ini adalah video yang sedang diperbaiki, jadi gerakannya tidak akan berubah. Pilih video lain. Saldo HeyGen belum terpakai."


def bases(db: Session, vid: uuid.UUID | None = None) -> list[BaseOut]:
    """Video HeyGen asli yang pernah diunggah. Hasil buatan MANABI tidak dipakai lagi sebagai dasar supaya gambarnya tidak menurun.
    vid = video yang gesturnya diperbaiki, supaya gerakannya sendiri tidak ditawarkan."""
    x = db.get(ExplainerVideo, vid) if vid else None
    rows = db.scalars(_base_query().where(ExplainerVideo.id.not_in(_own_moves(db, x) if x else ())).order_by(ExplainerVideo.created_at.desc()).limit(40))
    return [BaseOut(id=x.id, title=x.title, lang=x.lang, duration=x.duration, status=x.status, url=file_url(x.original_key, x.mime_type, f"{x.id}/base-file"), good=_good_range(x), created_at=x.created_at) for x in rows]


def _good_range(x: ExplainerVideo) -> tuple[float, float] | None:
    """Rentang gestur bagus terpanjang hasil pembacaan gestur, hanya bila detiknya memang milik berkas asli yang dipakai sebagai dasar."""
    g = getattr(x, "gestures", None) or {}
    if g.get("status") != "done" or g.get("on") != "original":
        return None
    return next(((b["start"], min(b["end"], x.duration)) for b in g.get("bases") or [] if min(b["end"], x.duration) - b["start"] >= MIN_BASE), None)


def _ready_track(x: ExplainerVideo) -> dict:
    t = track(x)
    if not t or t["state"] != "ready":
        raise _err(409, "voice_required", "Buat dan dengarkan suaranya dulu. Naskah yang diubah perlu dibuatkan suara baru.")
    return t


def length(x: ExplainerVideo) -> float:
    """Perkiraan lama videonya sebelum ada suaranya: ucapan dan jeda di naskah."""
    return round(sum(speech.seconds(v, x.lang) if kind == "say" else float(v) for p in script(x) for kind, v in script_marks.split(p.get("rich") or p["text"]) if kind in ("say", "pause")), 1)


def price(db: Session, vid: uuid.UUID, mode: str, voice: str | None = None) -> PriceOut:
    """voice diisi = video satu proses, lamanya masih perkiraan dari naskah."""
    x = db.get(ExplainerVideo, vid)
    if x is None:
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    if voice:
        _direct_ok(x, mode, voice)
    seconds, mark = (length(x), fingerprint(x, voice)) if voice else (_ready_track(x)["seconds"], None)
    db.commit()
    cost, unit, official, left, note = heygen.LIST_PRICE[mode] * seconds / 60, "usd", False, None, None
    if heygen.configured():
        if mode not in heygen.AVATARS:  # HeyGen belum bisa menghitung perkiraan untuk video avatar
            try:
                cost, unit = heygen.estimate(mode, seconds)
                official = True
            except heygen.HeyGenError as e:
                note = str(e)
        try:
            left = heygen.balance()
        except heygen.HeyGenError as e:
            note = note or str(e)
    return PriceOut(mode=mode, seconds=seconds, cost=round(cost, 2), unit=unit, official=official, balance=left, key_ready=heygen.configured(), note=note, mark=mark)


def _direct_ok(x: ExplainerVideo, mode: str, voice: str) -> None:
    if repaired(x):
        raise _err(409, "repair_only", "Perbaikan gestur memakai suara video aslinya, jadi tidak dibuat lewat satu proses.")
    if mode not in heygen.AVATARS or not _same(voice):
        raise _err(422, "direct_invalid", "Video satu proses memerlukan avatar HeyGen dan suara yang sama dengan video HeyGen Anda.")
    _filled(x)


# ------------------------------------------------------------------ membuat video

def make(db: Session, user: User, vid: uuid.UUID, body: MakeIn) -> ExplainerVideo:
    """Admin menekan Buat video. Inilah persetujuan pemakaian saldonya."""
    x = _draft(db, vid, script=False)
    if body.direct:
        _direct_ok(x, body.mode, body.voice or "")
        if fingerprint(x, body.voice) != body.track:
            raise _err(409, "script_changed", "Naskah atau gayanya sudah berubah. Periksa lagi biayanya sebelum membuat video.")
        t = {"seconds": length(x)}
    else:
        t = _ready_track(x)
    if not body.direct and t["id"] != body.track:
        raise _err(409, "voice_changed", "Suaranya sudah berganti. Dengarkan lagi sebelum membuat video.")
    if not heygen.configured():
        raise _err(409, "heygen_key_required", "Kunci API HeyGen belum diisi. Isi dulu di Settings, bagian Video Sensei.")
    if not get_settings().remote_worker_enabled:
        raise _err(503, "worker_unavailable", "AI Worker belum aktif di server ini, jadi video dasar tidak bisa disiapkan")
    if body.mode in heygen.AVATARS:
        return _make_avatar(db, user, x, t, body)
    base = db.scalar(_base_query().where(ExplainerVideo.id == body.base_id))
    if base is None:
        raise _err(404, "base_missing", "Video dasar ini sudah tidak ada. Pilih yang lain.")
    if base.id in _own_moves(db, x):
        raise _err(422, "base_same", SAME_MOVES)
    end = min(body.end, base.duration)
    if end - body.start < MIN_BASE:
        raise _err(422, "base_short", f"Bagian video dasar minimal {MIN_BASE:.0f} detik")
    g = _set(x, state="base", error=None, mode=body.mode, base={"id": str(base.id), "title": base.title, "start": round(body.start, 2), "end": round(end, 2)},
             avatar=None, direct=None, seconds=t["seconds"], nonce=uuid.uuid4().hex, base_key=None, assets=None, lipsync_id=None, submitted_at=None, lease=None, tries=0, by=str(user.id))
    x.status, x.error, x.progress, x.attempts, x.seen_at = "processing", None, 0, 0, None
    audit.record(db, "explainer_video.make", user.id, "explainer_video", str(x.id), meta={"mode": g["mode"], "seconds": g["seconds"], "base": g["base"]["id"]})
    return x


_seen: tuple[float, frozenset, dict | None] | None = None


def _like(known: set[str]) -> dict | None:
    """Pengaturan video HeyGen terakhir milik user, supaya pilihan awalnya sama. Diingat 10 menit. Tidak terbaca = tanpa pilihan awal."""
    global _seen
    if not known:
        return None
    if _seen and _seen[1] == known and time.monotonic() - _seen[0] < 600:
        return _seen[2]
    try:
        found = heygen.last_look(known)
    except (heygen.HeyGenError, AttributeError, KeyError, TypeError) as e:  # susunan yang tidak dikenali tidak boleh menahan daftar avatar
        log.warning("Pengaturan video HeyGen terakhir tidak terbaca: %s", e if isinstance(e, heygen.HeyGenError) else type(e).__name__)
        return None
    _seen = (time.monotonic(), frozenset(known), found)
    return found


def avatars() -> AvatarsOut:
    if not heygen.configured():
        return AvatarsOut(items=[], note="Kunci API HeyGen belum diisi. Isi dulu di Settings, bagian Video Sensei.")
    try:
        found = heygen.avatars()
    except heygen.HeyGenError as e:
        return AvatarsOut(items=[], note=f"Avatar dari HeyGen tidak bisa dibaca: {e}")
    return AvatarsOut(items=[AvatarOut(id=a.id, name=a.name, image=a.image, modes=a.modes) for a in found], like=_like({a.id for a in found}),
                      note=None if found else "Belum ada avatar di akun HeyGen ini yang gerakannya bisa diarahkan lewat API.")


MOVES = 9                          # gestur terbanyak di satu video HeyGen milik user
MOVE_HEAD = "Do each of these gestures exactly once, at the stated moment in the script: "
MOVE_TAIL = ". Raise the hand just before that moment, hold the gesture for about one second, then lower the hand back to rest. Do not repeat them anywhere else."


def motion(x: ExplainerVideo) -> tuple[str, bool]:
    """(arahan gerak untuk HeyGen, gerakannya dibuat tenang). Gestur diikat ke kata yang diucapkan, dengan kalimat yang sama seperti video
    HeyGen milik user (docs/92). HeyGen mengikutinya sebisanya."""
    s = (x.gen or {}).get("style") or {}
    if not s.get("gestures", True):
        return "A friendly teacher speaking to students. Keeps both hands low, relaxed and still. Natural blinking and small head nods.", True
    calm = s.get("style", "none") != "none" and s.get("intensity") == "subtle"
    own = ((x.gen or {}).get("track") or {}).get("own") and not (x.gen or {}).get("direct")  # kata di rekaman sendiri belum tentu sama dengan naskahnya
    moves = [] if own and not repaired(x) else script_marks.anchors([p.get("rich") or p["text"] for p in script(x)])
    for n in range(min(MOVES, len(moves)), 0, -1):  # terlalu banyak = diambil merata dari awal sampai akhir
        some = [moves[round(i * (len(moves) - 1) / max(1, n - 1))] for i in range(n)]
        text = MOVE_HEAD + "; ".join(f"{script_marks.GESTURES[g]} {'when' if k < 2 else f'the {_nth(k)} time'} you say '{w}'" for g, w, k in some) + MOVE_TAIL
        if len(text) <= heygen.MOTION_MAX:
            return text, calm
    return ("A friendly teacher presenting a lesson. " + ("Small, relaxed, varied hand gestures" if calm else "Lively, expressive, varied hand gestures")
            + " that follow the speech. Hands return to a natural resting position between gestures and never freeze in the air."), calm


def _nth(n: int) -> str:
    return {2: "second", 3: "third", 4: "fourth", 5: "fifth"}.get(n) or f"{n}{'th' if 10 < n % 100 < 14 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def _make_avatar(db: Session, user: User, x: ExplainerVideo, t: dict, body: MakeIn) -> ExplainerVideo:
    try:
        a = next((a for a in heygen.avatars() if a.id == body.avatar_id), None)
    except heygen.HeyGenError as e:
        raise _err(503, "heygen_avatar", str(e)) from e
    if a is None or body.mode not in a.modes:
        raise _err(422, "avatar_missing", "Avatar ini tidak ada di akun HeyGen atau tidak mendukung mutu yang dipilih. Pilih yang lain.")
    voice = body.voice if body.direct else None
    _set(x, state="submit", error=None, mode=body.mode, base=None, avatar={"id": a.id, "name": a.name},
         direct={"voice": voice, "voice_name": _voice_name(voice)} if voice else None, seconds=t["seconds"], nonce=uuid.uuid4().hex,
         base_key=None, assets=None, lipsync_id=None, submitted_at=None, waiting_since=None, lease=None, tries=0, by=str(user.id))
    x.status, x.error, x.progress, x.attempts, x.seen_at = "processing", None, 0, 0, None
    audit.record(db, "explainer_video.make", user.id, "explainer_video", str(x.id), meta={"mode": body.mode, "seconds": t["seconds"], "avatar": a.id, "direct": body.direct})
    return x


def _result(g: dict) -> heygen.Lipsync:
    return (heygen.get_video if g.get("avatar") else heygen.get)(g["lipsync_id"])


def base_job(db: Session, x: ExplainerVideo) -> dict:
    """Tugas AI Worker: gerak dari video dasar diulang sampai sepanjang suaranya, lalu suara itu dipasang di dalamnya."""
    from app.services.explainer_video import result_key
    b = db.get(ExplainerVideo, uuid.UUID(x.gen["base"]["id"]))
    if b is None or not b.original_key:
        raise _err(503, "base_missing", "Video dasarnya sudah dihapus")
    st = get_storage(b.storage_backend)
    return {"make_base": {"url": st.presign_get(b.original_key, mime=b.mime_type), "voice": get_storage().presign_get(x.gen["track"]["key"], mime="audio/mpeg"),
                          "start": x.gen["base"]["start"], "end": x.gen["base"]["end"],
                          "seconds": x.gen["seconds"] + 0.1, "max_bytes": heygen.ASSET_MAX - 2 * 1024 * 1024},
            "upload": get_storage("s3").presign_upload(result_key(x), "video/mp4", heygen.ASSET_MAX, ttl=3 * 3600)}


def base_done(x: ExplainerVideo, key: str) -> None:
    _set(x, state="submit", base_key=key, lease=None)
    x.progress = 100


def back(x: ExplainerVideo, message: str) -> None:
    """Kembali menjadi naskah beserta alasannya. Suara dan naskahnya tetap ada, jadi tinggal menekan Buat video lagi."""
    _set(x, state="idle", error=message[:400], lease=None, base_key=None, assets=None, retry=None)
    x.status, x.error, x.progress, x.seen_at = "draft", None, 0, None


def _remove(*keys: str) -> None:
    for k in keys:
        try:
            get_storage().delete(k)
        except StorageError as e:
            log.warning("Berkas sementara tidak terhapus: %s", e)


def kick(vid: uuid.UUID) -> None:
    threading.Thread(target=run, args=(vid,), daemon=True, name=f"heygen-{vid}").start()


def ensure(x: ExplainerVideo) -> None:
    """Dipanggil saat status dibaca: lanjutkan pekerjaan yang terputus, mis. karena server dimulai ulang."""
    if active(x) and state(x) != "base" and (not x.gen.get("lease") or _age(x.gen, "lease_at") > LEASE):
        kick(x.id)


def resume(x: ExplainerVideo) -> bool:
    """Tombol Proses ulang untuk video yang berhenti di tengah HeyGen. Tidak pernah membuat video kedua."""
    if x.original_key or state(x) not in ACTIVE[1:]:
        return False
    _set(x, lease=None, tries=0, waiting_since=_now().isoformat())
    return True


def run(vid: uuid.UUID) -> None:
    from app.db.session import SessionLocal
    lease = uuid.uuid4().hex
    with SessionLocal() as db:
        x = _lock(db, vid)
        if x is None or not active(x) or state(x) == "base" or (x.gen.get("lease") and _age(x.gen, "lease_at") <= LEASE):
            return
        _set(x, lease=lease, lease_at=_now().isoformat(), waiting_since=x.gen.get("waiting_since") or _now().isoformat())
        db.commit()
        stop = threading.Event()
        threading.Thread(target=_hold, args=(vid, lease, stop), daemon=True).start()
        try:
            _work(db, vid, lease)
        finally:
            stop.set()


def _hold(vid: uuid.UUID, lease: str, stop: threading.Event) -> None:
    """Selama unggahan atau unduhan berjalan, video ini tetap milik proses ini."""
    from app.db.session import SessionLocal
    while not stop.wait(BEAT):
        try:
            with SessionLocal() as db:
                if _mine(db, vid, lease) is None:
                    return
                db.commit()
        except Exception as e:  # noqa: BLE001 - tanda berikutnya dicoba lagi
            log.warning("Tanda pembuat video gagal ditulis: %s", type(e).__name__)


def _work(db: Session, vid: uuid.UUID, lease: str) -> None:
    while True:
        try:
            pause = _step(db, vid, lease)
        except heygen.HeyGenError as e:
            db.rollback()
            pause = _trouble(db, vid, lease, e)
        except Exception as e:  # noqa: BLE001 - satu kesalahan tidak boleh menghilangkan video yang sudah dibayar
            log.exception("Video %s dari HeyGen terhenti: %s", vid, type(e).__name__)
            db.rollback()
            pause = _trouble(db, vid, lease, heygen.HeyGenError("Penyimpanan atau server sedang bermasalah", temporary=True))
        if pause is None:
            return
        time.sleep(pause)


def _mine(db: Session, vid: uuid.UUID, lease: str) -> ExplainerVideo | None:
    x = _lock(db, vid)
    if x is None or not active(x) or x.gen.get("lease") != lease:
        db.commit()
        return None
    _set(x, lease_at=_now().isoformat())
    return x


def _trouble(db: Session, vid: uuid.UUID, lease: str, e: heygen.HeyGenError) -> float | None:
    x = _mine(db, vid, lease)
    if x is None:
        return None
    g = x.gen
    log.warning("Video %s, tahap %s: %s", vid, g["state"], e)
    tries = _set(x, tries=g.get("tries", 0) + 1)["tries"]
    if e.temporary and tries < 8:
        _set(x, retry=str(e)[:300])
        db.commit()
        return max(e.wait, min(60.0, POLL * tries))
    if g["state"] == "submit" and (not e.temporary or not g.get("submitted_at")):  # ditolak atau berkasnya tidak sampai, jadi belum ada yang dibuat
        base = g.get("base_key")
        back(x, f"{e}. Sudah dicoba {tries} kali, dan saldo HeyGen belum terpakai. Tekan Buat video lagi" if e.temporary else str(e))
        db.commit()
        if base:
            _remove(base)
        return None
    # Mungkin sudah dibuat dan ditagih: jangan dibuang, dilanjutkan lewat Proses ulang dengan kiriman yang sama
    x.status, x.error = "failed", f"{e}. Tekan Proses ulang untuk melanjutkan. Video yang sama tidak dibuat dua kali."
    _set(x, lease=None)
    db.commit()
    return None


def _step(db: Session, vid: uuid.UUID, lease: str) -> float | None:
    """Satu langkah. Mengembalikan jeda sebelum langkah berikutnya, None = selesai atau bukan milik proses ini lagi."""
    x = _mine(db, vid, lease)
    if x is None:
        return None
    g, title, user = dict(x.gen), x.title, x.created_by
    db.commit()  # jangan menahan baris selama bicara dengan HeyGen
    if g["state"] == "submit":
        return _submit(db, vid, lease, g, title)
    if g["state"] == "wait":
        got = _result(g)
        if got.status == "failed":
            x = _mine(db, vid, lease)
            if x:
                back(x, f"HeyGen gagal membuat video ini: {(got.message or 'tanpa keterangan').rstrip('. ')}. Menurut HeyGen, kiriman yang gagal tidak ditagih.")
                db.commit()
                if g.get("base_key"):
                    _remove(g["base_key"])
            return None
        if got.status != "completed" or not got.url:
            if _age(g, "waiting_since") > MAX_WAIT:
                raise heygen.HeyGenError("HeyGen belum selesai setelah 6 jam")
            if g.get("tries") and (x := _mine(db, vid, lease)):
                _set(x, tries=0, retry=None)
                db.commit()
            return POLL
        x = _mine(db, vid, lease)
        if x is None:
            return None
        _set(x, state="fetch", tries=0, retry=None)
        db.commit()
        return 0
    return _fetch(db, vid, lease, g, user)


def _submit(db: Session, vid: uuid.UUID, lease: str, g: dict, title: str) -> float | None:
    if _age(g, "submitted_at") > IDEM_LIFE and g.get("submitted_at"):
        raise heygen.HeyGenError("Kiriman ini sudah lebih dari sehari dan belum jelas hasilnya. Periksa daftar video di HeyGen sebelum membuat lagi")
    assets, direct = g.get("assets") or {}, g.get("direct")
    if g.get("base") and not g.get("submitted_at") and uuid.UUID(g["base"]["id"]) in _own_moves(db, db.get(ExplainerVideo, vid)):
        x = _mine(db, vid, lease)
        if x:  # dikirim sebelum pilihan ini ditolak: dihentikan sebelum saldonya terpakai
            back(x, SAME_MOVES)
            db.commit()
            _remove(g["base_key"])
        return None
    db.commit()
    need = [] if direct else [("audio", g["track"]["key"], "suara.mp3", "audio/mpeg"), *([] if g.get("avatar") else [("video", g["base_key"], "dasar.mp4", "video/mp4")])]
    for what, key, name, mime in need:  # satu proses: tidak ada berkas yang perlu dikirim lebih dulu
        if assets.get(what):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            assets = {**assets, what: heygen.upload(get_storage().download_to(key, Path(tmp) / name), name, mime)}
        x = _mine(db, vid, lease)
        if x is None:
            return None
        _set(x, assets=assets)  # yang sudah sampai tidak dikirim ulang
        db.commit()
    x = _mine(db, vid, lease)
    if x is None:
        return None
    _set(x, assets=assets, submitted_at=g.get("submitted_at") or _now().isoformat())
    moves, words = motion(x), one_script(x)
    db.commit()
    if g.get("avatar"):
        sound = heygen.spoken(direct["voice"].removesuffix(clone_voice.SAME), words) if direct else heygen.recorded(assets["audio"])
        made = heygen.create_avatar(g["avatar"]["id"], sound, g["mode"], *moves, f"MANABI {title}", f"{g['nonce']}-video-baru")
    else:
        made = heygen.create(assets["video"], assets["audio"], g["mode"], f"MANABI {title}", f"{g['nonce']}-video-baru")
    x = _mine(db, vid, lease)
    if x is None:
        log.error("Video HeyGen %s selesai dikirim tetapi barisnya %s sudah berubah", made, vid)
        return None
    _set(x, state="wait", lipsync_id=made, tries=0, retry=None, waiting_since=_now().isoformat())
    db.commit()
    return POLL


def _fetch(db: Session, vid: uuid.UUID, lease: str, g: dict, user: uuid.UUID | None) -> float | None:
    from app.services import explainer_video as ev
    got = _result(g)  # tautan hasil berumur pendek, jadi selalu diminta baru
    if not got.url:
        raise heygen.HeyGenError("Tautan hasil video belum tersedia", temporary=True)
    key = f"explainer-videos/{vid}/asli-{g['nonce'][:12]}.mp4"
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "hasil.mp4"
        size = heygen.download(got.url, path, media_service.VIDEO_MAX_MB * 1024 * 1024)
        get_storage().upload_file(path, key, "video/mp4")
    x = _mine(db, vid, lease)
    if x is None:
        return None
    temp, t = files(x), x.gen.get("track") or {}
    if direct := x.gen.get("direct"):  # suaranya lahir bersama videonya, dicatat supaya mesin suaranya tetap disebut
        t = {"id": g["nonce"], "state": "ready", "hash": "", **direct, "done": 1, "total": 1, "seconds": g["seconds"], "error": None}
    if repaired(x):
        pass  # ucapan dan papannya sudah ada
    elif t.get("own") and any(not p["text"].strip() for p in x.script):
        x.script = []  # tidak ada naskahnya, jadi papan disusun dari ucapan seperti video yang diunggah
    elif x.gen.get("sheet"):  # satu lembar = satu papan, bukan satu papan per baris
        x.script = [{"kind": "pattern", "ref": None, "focus_option": None, "order": [], "text": " ".join(p["text"] for p in x.script)}]
    _set(x, state="done", lease=None, tries=0, retry=None, base_key=None, assets=None, sample=None, track={**t, "key": None})
    x.original_key, x.storage_backend, x.mime_type, x.size_bytes = key, get_settings().resolved_storage_backend, "video/mp4", size
    x.filename = f"{x.title[:60]} (dibuat di MANABI).mp4"
    x.progress, x.attempts, x.seen_at = 0, 0, None
    db.commit()
    _remove(*temp)
    ev.dispatch(db, x)  # selanjutnya sama dengan video yang diunggah: latar, papan, lalu tinjauan admin
    return None


# ------------------------------------------------------------------ keluaran

def out(x: ExplainerVideo) -> MakerOut | None:
    if x.gen is None and x.status != "draft":
        return None
    g, t = x.gen or {}, track(x)
    return MakerOut(state=state(x), written=bool(g.get("written")), unsourced=bool(x.source.get("ai_written")) and not x.board_material, error=g.get("error"), mode=g.get("mode"), base=g.get("base"), avatar=g.get("avatar"), direct=bool(g.get("direct")), retry=g.get("retry") if active(x) else None, seconds=g.get("seconds"), says=g.get("says") or [], style=g.get("style"), sheet=bool(g.get("sheet")), repair=repaired(x), rates=heygen.LIST_PRICE, unsaid=unsaid(x),
                    track=None if t is None else {k: t[k] for k in ("id", "state", "done", "total", "seconds", "error")} | {"voice": t.get("voice"), "own": bool(t.get("own"))},
                    sample=None if (s := sample(x)) is None else {k: s[k] for k in ("id", "state", "voice", "error", "cost")} | {"old": bool(s.get("old"))},
                    stale=t is None and x.status == "draft" and bool((g.get("track") or {}).get("key")))


def voice_credit(x: ExplainerVideo) -> str | None:
    """Nama mesin suara yang wajib disebut bila video ini memakai suara buatan mesin."""
    t = (x.gen or {}).get("track") or {}
    clone = state(x) == "done" and bool(t.get("voice"))
    copied = ((x.gen or {}).get("repair") or {}).get("credit")  # suaranya disalin dari video asal
    said = [p["text"] for p in x.script] if state(x) == "done" and not clone and not t.get("own") else []
    said += [f["text"] for f in x.fixes if f["action"] == "voice" and not f.get("by")]
    same = clone and t["voice"].endswith(clone_voice.SAME)
    names = [clone_voice.CREDIT_SAME] if same else []
    names += [clone_voice.CREDIT] if (clone and not same) or any(f.get("by") for f in x.fixes) else []
    if said:
        names += [tts.credit("male"), *([speech.MULTI_CREDIT] if any(_voice_lang(t, x.lang) != "ja" for t in said) else [])]
    return ", ".join(dict.fromkeys(n for part in ([copied] if copied else []) + names for n in part.split(", "))) or None


def file_url(key: str, mime: str, path: str) -> str:
    from app.services.explainer_video import URL_TTL
    if get_settings().resolved_storage_backend == "s3":
        return get_storage("s3").presign_get(key, mime=mime, ttl=URL_TTL)
    return f"/api/v1/admin/explainer-videos/{path}"  # development


def track_response(db: Session, vid: uuid.UUID):
    x = db.get(ExplainerVideo, vid)
    t = track(x) if x else None
    if not t or not t["key"]:
        raise _err(404, "not_found", "Suaranya belum dibuat")
    return t["key"], "audio/mpeg"


def sample_response(db: Session, vid: uuid.UUID):
    x = db.get(ExplainerVideo, vid)
    s = sample(x) if x else None
    if not s or not s["key"]:
        raise _err(404, "not_found", "Contohnya belum dibuat")
    return s["key"], "audio/mpeg"


def base_response(db: Session, vid: uuid.UUID):
    x = db.scalar(_base_query().where(ExplainerVideo.id == vid))
    if x is None:
        raise _err(404, "not_found", "Video dasar tidak ditemukan")
    return x.original_key, x.mime_type


