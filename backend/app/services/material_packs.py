"""Paket Materi (docs/168): folder kata dan kanji yang disimpan siswa dari materi atau ditandai favorit, 50 kartu per folder.

Namanya KJ-N1-Materi.01 untuk kanji dan KT-N1-Materi.01 untuk kotoba (nama dari user). Paket penuh = folder berikutnya dibuat
otomatis. Kode KK di MATERIAL_CODES (aturan 51) tetap untuk materi kosakata di Tambah Materi, bukan untuk paket ini. Kartu tetap di foldernya, jadi kemajuan paket tidak bergeser."""
import uuid

from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.models.content import Kanji, Vocabulary
from app.models.enums import ContentOrigin, StudyCardKind
from app.models.learning import MaterialPack, StudyCard
from app.models.user import User

PACK_SIZE = 50
CODE = {StudyCardKind.KANJI: "KJ", StudyCardKind.VOCABULARY: "KT"}


def base_name(kind: StudyCardKind, level: int) -> str:
    """KJ-N1. Level 0 = di luar daftar level."""
    return f"{CODE[kind]}-{f'N{level}' if level else 'Luar'}"


def official_name(kind: StudyCardKind, level: int, number: int) -> str:
    """Paket daftar level di halaman flashcard: KJ-N1-01 untuk kanji, KT-N1-01 untuk kotoba (docs/167, docs/171)."""
    return f"{base_name(kind, level)}-{number:02d}"


def pack_name(pack: MaterialPack) -> str:
    return f"{base_name(pack.kind, pack.level)}-Materi.{pack.number:02d}"


def _level(db: Session, card: StudyCard) -> int:
    if card.kind == StudyCardKind.KANJI:
        return db.scalar(select(Kanji.jlpt_level).where(Kanji.character == card.term.strip(), Kanji.origin == ContentOrigin.SOURCE)) or 0
    # Di database, kata benda yang juga kata kerja dibaca dengan する (経験 けいけんする), jadi keduanya dicocokkan
    word = Vocabulary.id == card.vocabulary_id if card.vocabulary_id else and_(
        Vocabulary.lemma == card.term, Vocabulary.reading.in_([card.reading, card.reading + "する"]), Vocabulary.origin == ContentOrigin.SOURCE)
    return card.jlpt_level or db.scalar(select(func.max(Vocabulary.jlpt_level)).where(word)) or 0


def file(db: Session, card: StudyCard) -> MaterialPack:
    """Masukkan kartu ke folder pertama di levelnya yang belum penuh, atau buat folder baru. Yang sudah di folder yang benar dibiarkan."""
    # Satu per satu untuk tiap siswa, supaya dua simpanan bersamaan tidak membuat folder yang sama atau melewati 50
    db.execute(select(User.id).where(User.id == card.user_id).with_for_update())
    level = _level(db, card)
    now = db.get(MaterialPack, card.pack_id) if card.pack_id else None
    if now is not None and now.level == level:
        return now
    card.pack_id = None
    db.flush()
    packs = list(db.scalars(select(MaterialPack).where(MaterialPack.user_id == card.user_id, MaterialPack.kind == card.kind,
                                                       MaterialPack.level == level).order_by(MaterialPack.number)))
    size = dict(db.execute(select(StudyCard.pack_id, func.count()).where(StudyCard.pack_id.in_([p.id for p in packs]))
                           .group_by(StudyCard.pack_id)).all())
    pack = next((p for p in packs if size.get(p.id, 0) < PACK_SIZE), None)
    if pack is None:
        pack = MaterialPack(user_id=card.user_id, kind=card.kind, level=level, number=packs[-1].number + 1 if packs else 1)
        db.add(pack)
        db.flush()
    card.pack_id = pack.id
    db.flush()
    return pack


def star(db: Session, card: StudyCard, on: bool) -> None:
    """Tanda favorit. Menyala = masuk folder, dimatikan = keluar dari folder, tidak berubah = tidak apa-apa."""
    if card.bookmarked == on:
        return
    card.bookmarked = on
    if on:
        file(db, card)
    else:
        card.pack_id = None
        db.flush()


def relevel(db: Session, card: StudyCard) -> None:
    """Dipanggil setelah level kartunya diubah siswa: kartu pindah ke folder level barunya."""
    if card.pack_id:
        file(db, card)


def listing(db: Session, user_id: uuid.UUID, kind: StudyCardKind, level: int | None = None) -> list[tuple[MaterialPack, list[StudyCard]]]:
    """Folder yang ada isinya, kartunya menurut urutan disimpan."""
    stmt = select(MaterialPack).where(MaterialPack.user_id == user_id, MaterialPack.kind == kind)
    if level is not None:
        stmt = stmt.where(MaterialPack.level == level)
    packs = list(db.scalars(stmt.order_by(MaterialPack.level.desc(), MaterialPack.number)))
    cards: dict[uuid.UUID, list[StudyCard]] = {}
    for c in db.scalars(select(StudyCard).where(StudyCard.pack_id.in_([p.id for p in packs])).order_by(StudyCard.created_at, StudyCard.id)):
        cards.setdefault(c.pack_id, []).append(c)
    return [(p, cards[p.id]) for p in packs if p.id in cards]
