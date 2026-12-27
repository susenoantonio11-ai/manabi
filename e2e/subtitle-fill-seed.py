"""Isi contoh untuk e2e/subtitle-fill.mjs: dua video tayang, satu baru punya sebagian subtitle. Database lokal saja.
Jalankan dari folder backend: PYTHONPATH=. python ../e2e/subtitle-fill-seed.py (seed) atau python ../e2e/subtitle-fill-seed.py drain (selesaikan sisanya)."""
import sys
import uuid

from sqlalchemy import delete, select

from app.ai.subtitles import SUBTITLE_PROMPT_VERSION
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import AuditLog, ExplainerSubtitle, ExplainerVideo, GrammarPattern, SiteSetting
from app.services import subtitle_fill

if get_settings().environment == "production" or get_settings().ai_provider != "mock":
    sys.exit("Hanya untuk database lokal dengan AI_PROVIDER=mock")
SAID = ["Halo semua, hari ini kita belajar pola meminta izin.", "写真を撮ってもいいですか。", "Artinya bolehkah saya memotret."]
SCENE = {"kind": "pattern", "start": 0, "ref": None, "focus_option": None, "order": [], "points": [], "say": {"id": "", "ja": "", "en": ""}, "say_tokens": []}

with SessionLocal() as db:
    if sys.argv[1:] == ["drain"]:
        while subtitle_fill.step(db):
            pass
        sys.exit()
    db.execute(delete(ExplainerVideo).where(ExplainerVideo.filename == "contoh-e2e.mp4"))
    db.execute(delete(SiteSetting).where(SiteSetting.key == subtitle_fill.SETTING))
    db.execute(delete(AuditLog).where(AuditLog.action == subtitle_fill.TRIED))
    points = list(db.scalars(select(GrammarPattern).order_by(GrammarPattern.pattern).limit(2)))
    for i, g in enumerate(points):
        source = {"kind": "grammar", "title": g.pattern, "level": "N4", "heading": g.pattern, "heading_tokens": [{"s": g.pattern}], "reading": None, "meaning": {"id": "Contoh", "en": "Sample"},
                  "formation": None, "facts": [], "text": "", "examples": [], "similar": [], "questions": []}
        x = ExplainerVideo(target_key=f"grammar:{g.id}", title=g.pattern, lang="id", status="approved", source=source, source_hash="x", filename="contoh-e2e.mp4", size_bytes=1,
                           mime_type="video/mp4", storage_backend="local", video_key=f"{uuid.uuid4()}.mp4", scenes=[SCENE], duration=9, width=470, height=480,
                           captions=[{"start": n * 3, "end": n * 3 + 3, "text": t, "tokens": []} for n, t in enumerate(SAID)])
        db.add(x)
        db.flush()
        if i == 0:
            for lang in ("id", "en", "ja"):
                db.add(ExplainerSubtitle(video_id=x.id, lang=lang, version=SUBTITLE_PROMPT_VERSION, lines={t: f"contoh {lang}" for t in SAID}))
    db.commit()
    print(f"grammar:{points[0].id}")
