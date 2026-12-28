"""Kartu uji untuk e2e/flashcard-due.mjs: kanji dan kata dari beberapa level yang jadwal ulangnya sudah tiba.

Jalankan dari backend/ sesudah scripts.e2e_my_learning: PYTHONPATH=. python ../e2e/flashcard-due-seed.py. Hanya untuk komputer pengembang.
"""
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import Kanji, LearningProgress, StudyCard, User, Vocabulary
from app.models.enums import CollectionStatus, ContentOrigin, LearningItemType, StudyCardKind

if get_settings().environment == "production":
    raise SystemExit("Hanya untuk komputer pengembang.")
with SessionLocal() as db:
    user = db.scalar(select(User).where(User.email == "ml-siswa@example.com"))
    db.execute(delete(LearningProgress).where(LearningProgress.user_id == user.id))
    db.execute(delete(StudyCard).where(StudyCard.user_id == user.id))
    cards = []
    for level in (5, 3):
        k = db.scalar(select(Kanji).where(Kanji.jlpt_level == level, Kanji.origin == ContentOrigin.SOURCE).order_by(Kanji.position).limit(1))
        cards.append(StudyCard(kind=StudyCardKind.KANJI, term=k.character, meaning_id=k.meaning_id or "-"))
    for level in (5, 2):
        v = db.scalar(select(Vocabulary).where(Vocabulary.jlpt_level == level, Vocabulary.origin == ContentOrigin.SOURCE).order_by(Vocabulary.position, Vocabulary.id).limit(1))
        cards.append(StudyCard(kind=StudyCardKind.VOCABULARY, term=v.lemma, reading=v.reading, meaning_id=v.meaning_id or "-", vocabulary_id=v.id, jlpt_level=level))
    cards.append(StudyCard(kind=StudyCardKind.VOCABULARY, term="学び舎", reading="まなびや", meaning_id="rumah belajar"))
    for i, c in enumerate(cards):
        c.user_id, c.origin, c.status = user.id, ContentOrigin.USER, CollectionStatus.LEARNING
        db.add(c)
        db.flush()
        db.add(LearningProgress(user_id=user.id, item_type=LearningItemType(c.kind.value), item_id=c.id, interval_days=1, repetitions=1, correct_count=1,
                                due_at=datetime.now(UTC) - timedelta(days=9 - i)))
    db.commit()
