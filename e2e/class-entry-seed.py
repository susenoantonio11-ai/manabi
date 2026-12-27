"""Data uji e2e/class-entry.mjs (docs/160), HANYA untuk database lokal: satu video Sensei yang tayang di setiap kelas, bukan di pelajaran
pertama. Mencetak JSON {kelas: kunci}. Jalankan dari folder backend: python ../e2e/class-entry-seed.py [--clear]"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from sqlalchemy import delete, select  # noqa: E402

from app.db.session import SessionLocal  # noqa: E402
from app.models import ExplainerVideo, GrammarPattern, Vocabulary, VocabSet  # noqa: E402

MARK = "uji-class-entry.mp4"

with SessionLocal() as db:
    db.execute(delete(ExplainerVideo).where(ExplainerVideo.filename == MARK))
    keys = {}
    if "--clear" not in sys.argv:
        n5 = list(db.scalars(select(GrammarPattern).where(GrammarPattern.jlpt_level == 5).order_by(GrammarPattern.code)))
        first = db.scalars(select(VocabSet).where(VocabSet.owner_id.is_(None), VocabSet.level == 5).order_by(VocabSet.number)).first()
        words = list(db.scalars(select(Vocabulary).where(Vocabulary.set_id == first.id).order_by(Vocabulary.position)))
        keys = {"grammar": f"grammar:{n5[1].id}", "vocabulary": f"vocab:{words[4].id}", "kanji": "kanji:人", "reading": "lesson:reading-n5-2", "choukai": "lesson:choukai-clinic"}
        source = {"kind": "grammar", "title": "Video uji", "level": "N5", "heading": "Video uji", "heading_tokens": [{"s": "Video uji"}], "reading": None, "meaning": {"id": "Contoh", "en": "Sample"},
                  "formation": None, "facts": [], "text": "", "examples": [], "similar": [], "questions": []}
        scene = {"kind": "pattern", "start": 0, "ref": None, "focus_option": None, "order": [], "points": [], "say": {"id": "", "ja": "", "en": ""}, "say_tokens": []}
        for key in keys.values():
            line = {"start": 0, "end": 5, "text": "皆さん、こんにちは。", "tokens": []}
            db.add(ExplainerVideo(target_key=key, title="Video uji", lang="ja", status="approved", source=source, scenes=[scene], source_hash="uji", filename=MARK, size_bytes=1, mime_type="video/mp4",
                                  storage_backend="local", video_key="uji.mp4", width=640, height=360, duration=5, captions=[line]))
    db.commit()
    print(json.dumps(keys))
