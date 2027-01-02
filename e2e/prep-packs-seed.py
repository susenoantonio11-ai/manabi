"""Isi data uji untuk e2e/prep-packs.mjs: soal grammar dan choukai N2 untuk semua siswa, dua paket simulasi N2, dan akun siswa. HANYA untuk database lokal.

Pakai: cd backend && python ../e2e/prep-packs-seed.py (DATABASE_URL harus menunjuk ke localhost). Semua soalnya kalimat uji, bukan isi paket asli.
"""
import io
import json
import sys
import tempfile
import uuid
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from sqlalchemy import select  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models import ExamSession, Question, User  # noqa: E402
from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion  # noqa: E402
from app.schemas.questions import OptionIn, QuestionIn  # noqa: E402
from app.services import exam_pack, question_service  # noqa: E402

url = str(get_settings().database_url)
if "@localhost" not in url and "@127.0.0.1" not in url:
    sys.exit("Hanya untuk database lokal")

LEVEL = 2
OWN = {"grammar": [("fill_blank", 60), ("sentence_order", 25), ("text_grammar", 25)], "listening": [("listening_task", 12), ("quick_response", 10)]}
SIM = [("kanji", "kanji_reading", 5), ("vocabulary", "context", 7), ("vocabulary", "usage", 5), ("grammar", "fill_blank", 12), ("grammar", "sentence_order", 5),
       ("reading", "comprehension", 5), ("reading", "info_retrieval", 2), ("listening", "listening_task", 5), ("listening", "quick_response", 11)]
MP3 = b"\xff\xfb\x90\x00" + bytes(413)


def sim(n: int) -> bytes:
    qs, at = [], 0
    for cat, kind, count in SIM:
        for i in range(count):
            q = {"category": cat, "kind": kind, "prompt": "Pilih jawaban yang tepat.", "stem": f"シミュレーション{n}の{i + 1}番。田中さんは毎日日本語を（　　）います。", "options": ["勉強して", "食べて", "走って", "寝て"][:3 if kind == "quick_response" else 4],
                 "answer": 1, "why": "Kalimat uji."}
            if cat == "reading":
                q["passage"] = f"シミュレーション{n}の{kind}{i}。駅の近くに新しい図書館ができた。"
            if cat == "listening":
                q["clip"] = [at, at + 400]
                at += 500
            qs.append(q)
    name = f"JLPT.N{LEVEL}.Simulasi.{n:04d}"
    pack = {"name": name, "exam": "jlpt", "level": LEVEL, "audio": "audio/semua.mp3", "audio_title": f"JLPT-N{LEVEL}-choukai-Simulasi.{n:04d}", "seconds": 30, "questions": qs}
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("pack.json", json.dumps({"format": "manabi-exam-pack/1", "packs": [pack]}, ensure_ascii=False))
        z.writestr(f"{name}/audio/semua.mp3", MP3)
    return buf.getvalue()


with SessionLocal() as db:
    me = db.scalar(select(User).where(User.email == "demo@example.com"))
    student = db.scalar(select(User).where(User.email == "paket@example.com"))
    if not student:
        student = User(email="paket@example.com", password_hash=hash_password("DemoPass123!"), display_name="Siswa Paket")
        db.add(student)
        db.flush()
    db.query(ExamSession).filter_by(user_id=student.id).delete()    # mulai dari belum mengerjakan apa pun
    db.commit()
    if not db.scalar(select(QuestionBankRecord.id).where(QuestionBankRecord.title == "Paket uji N2 grammar")):
        for cat, kinds in OWN.items():
            r = QuestionBankRecord(kind="collection", collection_key=f"e2e:{uuid.uuid4()}", title=f"Paket uji N2 {cat}", jlpt_level=LEVEL, owner_id=me.id)
            db.add(r)
            db.flush()
            for kind, n in kinds:
                for i in range(n):
                    q = question_service.create_question(db, me, QuestionIn(category=cat, stem_ja=f"{kind}{i + 1}番。田中さんは毎日日本語を（　　）います。", difficulty=3, correct_position=1,
                                                                            options=[OptionIn(text_ja=x) for x in ("勉強して", "食べて", "走って", "寝て")]))
                    db.query(QuestionBankRecordQuestion).filter_by(question_id=q.id).delete()
                    q.question_type = kind
                    db.add(QuestionBankRecordQuestion(record_id=r.id, question_id=q.id))
                    db.flush()
                    db.query(Question).filter_by(id=q.id).update({Question.owner_id: None})
        db.commit()
        for n in (1, 2):
            with tempfile.NamedTemporaryFile(suffix=".zip") as f:
                f.write(sim(n))
                f.flush()
                print([x.name for x in exam_pack.add(db, me, Path(f.name))])
        db.commit()
    print("Selesai")
