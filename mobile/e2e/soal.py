"""Isi satu paket soal latihan N5 supaya emulator bisa menjalankan Persiapan dan Ujian kelas. HANYA untuk database lokal dan CI.

Pakai: cd backend && python ../mobile/e2e/soal.py
"""
import sys
import uuid
from datetime import UTC, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

from app.core.config import get_settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.models import User  # noqa: E402
from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion, QuestionBankTransfer  # noqa: E402
from app.schemas.questions import OptionIn, QuestionIn  # noqa: E402
from app.services import question_service  # noqa: E402

url = str(get_settings().database_url)
if "@localhost" not in url and "@127.0.0.1" not in url:
    sys.exit("Hanya untuk database lokal")

ASK = [("毎朝七時（　　）起きます。", ("に", "で", "を", "が")), ("駅まで歩いて十分（　　）かかります。", ("ぐらい", "だけに", "までに", "からに")),
       ("図書館（　　）本を読みます。", ("で", "に", "を", "へ")), ("雨が降っています（　　）、傘を持って行きます。", ("から", "まで", "より", "だけ"))]

with SessionLocal() as db:
    who = User(email=f"soal-{uuid.uuid4().hex[:8]}@example.com", password_hash=hash_password(uuid.uuid4().hex), display_name="Soal uji")
    db.add(who)
    db.flush()
    pack = QuestionBankRecord(kind="collection", collection_key=f"e2e:{uuid.uuid4()}", title="Paket uji N5", jlpt_level=5, owner_id=who.id)
    db.add(pack)
    db.flush()
    for n in range(12):
        stem, options = ASK[n % len(ASK)]
        q = question_service.create_question(db, who, QuestionIn(
            category="grammar", question_type="fill_blank", stem_ja=f"{n + 1}番：{stem}", difficulty=1, correct_position=1,
            explanation=f"Jawabannya 「{options[0]}」 karena paling cocok dengan kalimatnya.", options=[OptionIn(text_ja=x) for x in options]))
        db.query(QuestionBankRecordQuestion).filter_by(question_id=q.id).delete()
        db.add(QuestionBankRecordQuestion(record_id=pack.id, question_id=q.id))
    db.add(QuestionBankTransfer(record_id=pack.id, destination="learning_material", status="transferred", source_version=1, snapshot={}, transferred_at=datetime.now(UTC)))
    db.commit()
print("Selesai")
