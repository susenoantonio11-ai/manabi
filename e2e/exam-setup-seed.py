"""Isi data uji untuk e2e/exam-setup.mjs: 40 paket soal N3 dan 8 paket JFT milik akun demo. HANYA untuk database lokal.

Pakai: cd backend && python ../e2e/exam-setup-seed.py (DATABASE_URL harus menunjuk ke localhost).
"""
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from sqlalchemy import select  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models import MediaAsset, User  # noqa: E402
from app.models.enums import MediaKind  # noqa: E402
from app.models.question_bank import QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion  # noqa: E402
from app.schemas.questions import OptionIn, QuestionIn  # noqa: E402
from app.services import question_service  # noqa: E402

url = str(get_settings().database_url)
if "@localhost" not in url and "@127.0.0.1" not in url:
    sys.exit("Hanya untuk database lokal")

N3 = {"kanji": ["kanji_reading", "orthography"], "vocabulary": ["context", "paraphrase", "usage"], "grammar": ["fill_blank", "sentence_order", "text_grammar"],
      "reading": ["short", "mid", "long", "info_retrieval"], "listening": ["listening_task", "listening_point", "listening_summary", "listening_utterance", "quick_response"]}
JFT = {"vocabulary": ["word_meaning", "word_usage"], "kanji": ["jft_kanji_reading", "kanji_usage"], "grammar": ["grammar", "expression"],
       "reading": ["content", "information_search"], "listening": ["conversation", "shops_public", "announcement"]}

LENGTH = {"mid": 10, "long": 22}      # kalimat dalam satu bacaan
LINE = "駅の近くに新しい図書館ができて、多くの人が毎日ここで本を読んだり勉強したりしている。"

with SessionLocal() as db:
    me = db.scalar(select(User).where(User.email == "demo@example.com"))
    if db.scalar(select(QuestionBankRecord.id).where(QuestionBankRecord.title == "Paket uji N3 01")):
        sys.exit("Data uji sudah ada")
    sound = db.scalar(select(MediaAsset.id).where(MediaAsset.kind == MediaKind.AUDIO).limit(1))
    if not sound:
        sys.exit("Unggah satu audio dulu (node e2e/jlpt-simulation.mjs), supaya soal mendengar punya suara")
    shelves = {}
    for name in ("Uji N3", "Uji JFT"):
        shelves[name] = QuestionBankFolder(name=name, created_by=me.id)
        db.add(shelves[name])
    db.flush()
    for kinds, packs, level, shelf, title in ((N3, 40, 3, "Uji N3", "Paket uji N3 {:02d}"), (JFT, 8, 5, "Uji JFT", "Paket uji JFT {:02d}")):
        for n in range(1, packs + 1):
            r = QuestionBankRecord(kind="collection", collection_key=f"e2e:{uuid.uuid4()}", title=title.format(n), jlpt_level=level, owner_id=me.id, folder_id=shelves[shelf].id)
            db.add(r)
            db.flush()
            for cat, types in kinds.items():
                for t in types:
                    for i in (1, 2):
                        q = question_service.create_question(db, me, QuestionIn(
                            category=cat, stem_ja=f"田中さんは毎日学校で日本語を（　　）います。{n}の{i}", difficulty=3, correct_position=1,
                            passage_ja=f"{title.format(n)} {t}。{LINE * LENGTH.get(t, 3)}" if cat == "reading" else None,
                            options=[OptionIn(text_ja=x) for x in ("勉強して", "食べて", "走って", "寝て")]))
                        db.query(QuestionBankRecordQuestion).filter_by(question_id=q.id).delete()
                        q.question_type = None if t in ("short", "mid", "long") else t
                        if cat == "listening":
                            q.audio_asset_id = sound
                        db.add(QuestionBankRecordQuestion(record_id=r.id, question_id=q.id))
        db.commit()
    print("Selesai")
