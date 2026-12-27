"""Review flashcard SM-2 bersama untuk Kosakata & Kanji dan Master Kotoba: jadwal, status hafalan, dan log riwayat."""
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import CardReview, LearningProgress, StudyCard
from app.models.enums import CollectionStatus, LearningItemType, StudyCardKind
from app.services import srs

GRADE_Q = {"again": 1, "hard": 3, "good": 4, "easy": 5}
ITEM_TYPE = {StudyCardKind.VOCABULARY: LearningItemType.VOCABULARY, StudyCardKind.KANJI: LearningItemType.KANJI}
MASTERED_INTERVAL = 21  # hari. Interval review sepanjang ini dianggap dikuasai (konvensi kartu "matang")


def next_days(lp: LearningProgress) -> int:
    """Jarak hari bila kartu sekarang dinilai "good", untuk ditulis di tombol sebelum dijawab."""
    return srs.sm2(lp.ease_factor, lp.interval_days, lp.repetitions, GRADE_Q["good"])[1]


def last_again(db: Session, user_id: uuid.UUID, card_ids: list[uuid.UUID]) -> set[uuid.UUID]:
    """Kartu yang review terakhirnya dinilai "again"."""
    if not card_ids:
        return set()
    last = (select(CardReview.card_id, CardReview.grade,
                   func.row_number().over(partition_by=CardReview.card_id, order_by=CardReview.reviewed_at.desc()).label("rn"))
            .where(CardReview.user_id == user_id, CardReview.card_id.in_(card_ids)).subquery())
    return set(db.scalars(select(last.c.card_id).where(last.c.rn == 1, last.c.grade == "again")))


def state(card: StudyCard | None, lp: LearningProgress | None, again: bool, now: datetime) -> str:
    """not_started, learning, review (jatuh tempo atau terakhir dijawab lupa), atau mastered. Sama untuk kanji dan kosakata."""
    if card is None or (card.status == CollectionStatus.NEW and lp is None):
        return "not_started"
    if card.status == CollectionStatus.MASTERED:
        return "mastered"
    if again or (lp is not None and lp.due_at is not None and lp.due_at <= now):
        return "review"
    return "learning"


def review_card(db: Session, user_id: uuid.UUID, card: StudyCard, grade: str,
                now: datetime | None = None) -> tuple[LearningProgress, bool]:
    """Terapkan SM-2 ke kartu (jadwal per jenis: item_type vocabulary/kanji), perbarui status, catat ke card_reviews.
    Return (progress, otomatis_dikuasai)."""
    now = now or datetime.now(UTC)
    q = GRADE_Q[grade]
    item_type = ITEM_TYPE[card.kind]
    before = db.get(LearningProgress, (user_id, item_type, card.id))
    interval_before = before.interval_days if before else 0
    lp = srs.apply(db, user_id, item_type, card.id, q, now)
    auto = False
    if card.status == CollectionStatus.NEW:
        card.status = CollectionStatus.LEARNING
    if grade == "again" and card.status == CollectionStatus.MASTERED:
        card.status = CollectionStatus.LEARNING
    elif lp.interval_days >= MASTERED_INTERVAL and card.status != CollectionStatus.MASTERED:
        card.status, auto = CollectionStatus.MASTERED, True
    db.add(CardReview(user_id=user_id, card_id=card.id, kind=card.kind, grade=grade, quality=q,
                      interval_before=interval_before, interval_after=lp.interval_days, ease_after=lp.ease_factor,
                      reviewed_at=now))
    return lp, auto
