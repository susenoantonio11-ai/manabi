"""Jumlah paket dan soal per level di halaman promosi Smart Exam Room (docs/158).

Angkanya memakai kumpulan soal yang sama dengan menu Atur ujianmu, jadi selalu sama dengan yang bisa dikerjakan siswa.
"""
import threading
import time
import uuid
from collections import Counter
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from zoneinfo import ZoneInfo

from sqlalchemy import String, and_, case, cast, func, or_, select
from sqlalchemy.orm import Session

from app.models import ExamPackPart, Question
from app.models.enums import Category
from app.models.learning_material import LearningMaterial as LM
from app.models.learning_material import LearningMaterialAsset as LMA
from app.models.question_bank import QuestionBankRecord as QBR
from app.models.question_bank import QuestionBankRecordQuestion as QBRQ
from app.models.question_bank import QuestionBankTransfer as QBT
from app.schemas.exam_setup import SetupIn
from app.schemas.exam_stock import StockNew, StockRow
from app.services import exam_setup
from app.services import mock_blueprint as bp
from app.services.grammar_book import not_printed
from app.services.question_service import simulation_ready

ROOMS = ("n5", "n4", "n3", "n2", "n1", "jft")
KEEP = 30       # detik antara dua pemeriksaan apakah bank soal berubah
RECOUNT = 600   # detik. Tanpa perubahan pun dihitung ulang, supaya grafiknya ikut berganti hari
DAYS = 30       # panjang grafik pertumbuhan
NEW = timedelta(days=7)     # "Baru masuk" yang lebih lama dari ini tidak ditampilkan
NEW_MAX = 4
WIB = ZoneInfo("Asia/Jakarta")
SMALL = 5       # Sumber dengan soal kurang dari ini (mis. satu berkas audio) tidak disebut paket, supaya jumlahnya tidak membesar sendiri
# Pembaca tanpa akun: hanya soal yang memang terlihat oleh semua siswa
_VISITOR = SimpleNamespace(id=uuid.UUID(int=0))
_lock = threading.Lock()
_saved: tuple[float, datetime, list[StockRow]] | None = None
_counted: tuple[tuple, float] | None = None       # (tanda bank soal, kapan) dari hitungan penuh terakhir


def _simulations(room: str, per: Counter) -> int:
    """Berapa simulasi penuh yang bisa disusun tanpa soal yang sama, dari kelas yang soalnya paling sedikit."""
    if room == "jft":
        need = [([c.value for c in cats], sum(n for *_, n in kinds)) for _, _, cats, kinds in bp.JFT_FORMAT]
    else:
        need = [([c.value], n) for c, n in bp.TARGET[int(room[1])].items()]
    return min(sum(per[c] for c in cats) // n for cats, n in need if n)


def _mark(db: Session) -> tuple:
    """Tanda yang berubah bila ada soal atau materi yang ditambah, diubah, diterbitkan, atau ditarik. Jauh lebih ringan daripada menghitung ulang."""
    def of(model, at):
        return [select(func.count()).select_from(model).scalar_subquery(), select(func.max(at)).scalar_subquery()]

    return tuple(db.execute(select(*of(Question, Question.updated_at), *of(LM, LM.updated_at), *of(QBR, QBR.updated_at), *of(QBT, QBT.updated_at), *of(ExamPackPart, ExamPackPart.published_at),
                                   select(func.count()).select_from(QBRQ).scalar_subquery())).one())


def _since(db: Session) -> dict[uuid.UUID, datetime]:
    """{soal: sejak kapan terlihat semua siswa}. Soal dari materi dihitung sejak materinya terbit, bukan sejak drafnya dibuat."""
    def first(key, at, *joins):
        stmt = select(key.label("key"), func.min(at).label("at")).where(key.is_not(None))
        for j in joins:
            stmt = stmt.join(*j)
        return stmt.group_by(key)

    pub = LM.publish_status == "published"
    asset = (LMA, LMA.material_id == LM.id)
    files = [first(LM.document_id, LM.published_at).where(pub).subquery(), first(LMA.document_id, LM.published_at, asset).where(pub).subquery(),
             first(LM.media_asset_id, LM.published_at).where(pub).subquery(), first(LMA.media_asset_id, LM.published_at, asset).where(pub).subquery()]
    sets = (select(QBRQ.question_id.label("key"), func.min(QBT.transferred_at).label("at")).join(QBT, QBT.record_id == QBRQ.record_id)
            .where(QBT.destination == "learning_material", QBT.status.in_(("transferred", "outdated"))).group_by(QBRQ.question_id).subquery())
    # least dan greatest di Postgres melewati nilai kosong
    parts = (select(QBRQ.question_id.label("key"), ExamPackPart.category, ExamPackPart.published_at.label("at"))
             .join(ExamPackPart, ExamPackPart.record_id == QBRQ.record_id).subquery())
    opened = func.greatest(Question.created_at, func.least(*(f.c.at for f in files), sets.c.at, parts.c.at))
    stmt = select(Question.id, case((Question.owner_id.is_(None), Question.created_at), else_=opened)).where(Question.deleted_at.is_(None))
    for f, own in zip(files, (Question.source_document_id, Question.source_document_id, Question.audio_asset_id, Question.audio_asset_id), strict=True):
        stmt = stmt.outerjoin(f, f.c.key == own)
    return {qid: at for qid, at in db.execute(stmt.outerjoin(sets, sets.c.key == Question.id).outerjoin(parts, and_(parts.c.key == Question.id, parts.c.category == cast(Question.category, String))))}


def _growth(items: list, since: dict[uuid.UUID, datetime], now: datetime) -> tuple[list[int], list[StockNew]]:
    """Tambahan per hari (WIB, yang terakhir hari ini), dan tambahan terbaru yang dikelompokkan per kelas dan jam."""
    today = now.astimezone(WIB).date()
    added = [0] * DAYS
    news: dict[tuple, list[datetime]] = {}
    for i in items:
        at = since[i.id]
        ago = (today - at.astimezone(WIB).date()).days
        if 0 <= ago < DAYS:
            added[DAYS - 1 - ago] += 1
        if now - at < NEW:
            news.setdefault((i.category, at.replace(minute=0, second=0, microsecond=0)), []).append(at)
    fresh = [StockNew(at=max(ats), category=c, count=len(ats)) for (c, _), ats in news.items()]
    return added, sorted(fresh, key=lambda n: n.at, reverse=True)[:NEW_MAX]


def _row(db: Session, room: str, since: dict[uuid.UUID, datetime], printed: set[uuid.UUID], now: datetime) -> StockRow:
    jft = room == "jft"
    level = {} if jft else {"level": int(room[1])}
    every = exam_setup.load(db, _VISITOR, SetupIn(kind="prep", exam="jft" if jft else "jlpt", **level))
    per = Counter(i.category for i in every.items)
    size = Counter(i.package for i in every.items if i.package in every.packages)
    added, fresh = _growth(every.items, since, now)
    return StockRow(room=room, added=added, new=fresh, packages=sum(n >= SMALL for n in size.values()), questions={c.value: per[c.value] for c in Category},
                    simulations=_simulations(room, Counter(i.category for i in every.items if i.id not in printed)))


def rows(db: Session) -> tuple[datetime, list[StockRow]]:
    """(kapan diperiksa, isinya). Selama hitungan baru berjalan, pengunjung lain mendapat hitungan terakhir tanpa menunggu."""
    global _saved, _counted
    old = _saved
    if old and time.monotonic() - old[0] <= KEEP:
        return old[1:]
    if not _lock.acquire(blocking=old is None):
        return old[1:]
    try:
        if _saved is old:
            now, mark = datetime.now(UTC), _mark(db)
            if _saved and _counted and _counted[0] == mark and time.monotonic() - _counted[1] <= RECOUNT:
                _saved = (time.monotonic(), now, _saved[2])
            else:
                since = _since(db)
                # Soal buku tidak dipakai di simulasi karena kuncinya tercetak
                # begitu juga paket simulasi yang baru terbit sebagian
                printed = set(db.scalars(select(Question.id).where(or_(~not_printed(), ~simulation_ready()))))
                _saved = (time.monotonic(), now, [_row(db, r, since, printed, now) for r in ROOMS])
                _counted = (mark, time.monotonic())
        return _saved[1:]
    finally:
        _lock.release()
