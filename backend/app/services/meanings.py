"""Arti kanji, kosakata, dan contoh kalimat dalam bahasa yang dipilih siswa (docs/169).

Inggris dari kamus (KANJIDIC2, JMdict, Tatoeba). Bahasa lain diterjemahkan AI dari arti Inggris itu, sekali untuk semua siswa:
kanji di kanji_meanings, kata di dictionary_glosses (sama dengan Kamus), kalimat di ai_text_results. Arti Indonesia yang sudah ada
di Kanji Library dan Vocabulary selalu dipakai dulu dan tidak pernah ditimpa."""
import hashlib
from collections.abc import Iterable
from typing import NamedTuple

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.ai.dictionary import MEANINGS_BATCH, MEANINGS_SYSTEM, MEANINGS_VERSION, Glosses, meanings_prompt
from app.models import AITextResult, DictionaryGloss, Kanji, KanjiExample, KanjiMeaning, User, VocabExample, Vocabulary
from app.models.enums import ContentOrigin
from app.services import vocab_ref

Pair = tuple[str, str]
SENTENCE = "example_sentence"


class Meaning(NamedTuple):
    text: str
    ai: bool


def sentence_key(ja: str, lang: str) -> str:
    return hashlib.sha256("\x1f".join((SENTENCE, lang, ja)).encode("utf-8")).hexdigest()


def kanji(db: Session, rows: Iterable[Kanji], lang: str) -> dict[str, Meaning]:
    rows = list(rows)
    if lang == "en":
        return {k.character: Meaning(", ".join(k.meanings_en[:3]), False) for k in rows if k.meanings_en}
    chars = {k.id: k.character for k in rows}
    stored = db.execute(sa.select(KanjiMeaning.kanji_id, KanjiMeaning.meaning, KanjiMeaning.origin).where(
        KanjiMeaning.kanji_id.in_(chars), KanjiMeaning.lang == lang).order_by(KanjiMeaning.position.desc()))
    out = {chars[i]: Meaning(text, origin == ContentOrigin.AI_GENERATED) for i, text, origin in stored}
    if lang == "id":
        out |= {k.character: Meaning(k.meaning_id, k.meaning_id_origin == ContentOrigin.AI_GENERATED) for k in rows if k.meaning_id}
    return out


def words(db: Session, pairs: list[Pair], lang: str) -> dict[Pair, Meaning]:
    stored = db.scalars(sa.select(DictionaryGloss).where(DictionaryGloss.lang == lang, sa.tuple_(DictionaryGloss.word, DictionaryGloss.reading).in_(pairs)))
    out = {(g.word, g.reading): Meaning(g.meaning, g.checked_at is None) for g in stored}
    if lang == "id":
        known = db.scalars(sa.select(Vocabulary).where(Vocabulary.meaning_id.is_not(None), sa.tuple_(Vocabulary.lemma, Vocabulary.reading).in_(pairs)))
        out |= {(v.lemma, v.reading): Meaning(v.meaning_id, v.meaning_id_origin == ContentOrigin.AI_GENERATED) for v in known if v.meaning_id}
    return out


def sentences(db: Session, texts: list[str], lang: str) -> dict[str, Meaning]:
    keys = {sentence_key(ja, lang): ja for ja in texts}
    rows = db.execute(sa.select(AITextResult.key, AITextResult.content).where(AITextResult.key.in_(keys)))
    return {keys[key]: Meaning(content["text"], "checked" not in content) for key, content in rows}


def english_words(db: Session, pairs: list[Pair]) -> dict[Pair, str]:
    out = {(x.text_ja, x.reading): x.meaning_en for x in db.scalars(sa.select(KanjiExample).where(
        KanjiExample.kind == "word", KanjiExample.meaning_en.is_not(None), sa.tuple_(KanjiExample.text_ja, KanjiExample.reading).in_(pairs)))}
    out |= {p: "; ".join(e["g"][:3]) for p in pairs if (e := vocab_ref.best(*p))}
    out |= {(v.lemma, v.reading): "; ".join(v.meanings_en[:3]) for v in db.scalars(sa.select(Vocabulary).where(
        sa.tuple_(Vocabulary.lemma, Vocabulary.reading).in_(pairs))) if v.meanings_en}
    return out


def english_sentences(db: Session, texts: list[str]) -> dict[str, str]:
    """Hanya kalimat contoh yang memang ada di MANABI, jadi teks bebas tidak bisa dititipkan ke AI."""
    rows = [*db.execute(sa.select(KanjiExample.text_ja, KanjiExample.meaning_en).where(KanjiExample.kind == "sentence", KanjiExample.text_ja.in_(texts))),
            *db.execute(sa.select(VocabExample.sentence_ja, VocabExample.translation_en).where(VocabExample.sentence_ja.in_(texts)))]
    return {ja: en for ja, en in rows if en}


def make(db: Session, user: User, chars: list[str], pairs: list[Pair], texts: list[str], lang: str) -> None:
    """Terjemahkan yang belum ada dengan satu panggilan AI. Pemanggil yang melakukan commit."""
    from app.services.ai_service import _call

    if lang == "en":
        return
    rows = {k.character: k for k in db.scalars(sa.select(Kanji).where(Kanji.character.in_(chars), Kanji.origin == ContentOrigin.SOURCE))}
    have = kanji(db, rows.values(), lang)
    todo: list[tuple[Kanji | Pair | str, tuple[str, str, str]]] = [
        (k, (c, "kanji", ", ".join(k.meanings_en[:4]))) for c, k in rows.items() if c not in have and k.meanings_en]
    known = words(db, pairs, lang)
    todo += [(p, (*p, en)) for p, en in english_words(db, pairs).items() if p not in known]
    if lang != "ja":  # kalimatnya sendiri sudah bahasa Jepang
        done = sentences(db, texts, lang)
        todo += [(ja, (ja, "kalimat", en)) for ja, en in english_sentences(db, texts).items() if ja not in done]
    todo = todo[:MEANINGS_BATCH]
    if not todo:
        return
    res, usage = _call(db, user, system=MEANINGS_SYSTEM, content=meanings_prompt([(ja, kind, " ".join(en.split())) for _, (ja, kind, en) in todo], lang),
                       schema=Glosses, prompt_version=MEANINGS_VERSION, purpose="dictionary")
    for i, text in {x.index: x.meaning.strip()[:1000] for x in res.items}.items():
        if not 0 <= i < len(todo) or not text:
            continue
        # Siswa lain bisa selesai lebih dulu untuk arti yang sama: hasil pertama yang dipakai
        match todo[i][0]:
            case Kanji() as k:
                row = insert(KanjiMeaning).values(kanji_id=k.id, lang=lang, meaning=text, position=1, origin=ContentOrigin.AI_GENERATED, llm_model=usage.model)
                if lang == "id":
                    db.execute(sa.update(Kanji).where(Kanji.id == k.id, Kanji.meaning_id.is_(None)).values(meaning_id=text, meaning_id_origin=ContentOrigin.AI_GENERATED))
            case (word, reading):
                row = insert(DictionaryGloss).values(word=word, reading=reading, lang=lang, meaning=text, llm_model=usage.model)
            case ja:
                row = insert(AITextResult).values(key=sentence_key(ja, lang), kind=SENTENCE, lang=lang, content={"text": text, "ja": ja}, llm_model=usage.model)
        db.execute(row.on_conflict_do_nothing())


def read(db: Session, chars: list[str], pairs: list[Pair], texts: list[str], lang: str) -> dict:
    """Arti yang sudah tersimpan. Yang belum ada tidak ikut."""
    rows = db.scalars(sa.select(Kanji).where(Kanji.character.in_(chars), Kanji.origin == ContentOrigin.SOURCE))
    return {"kanji": [{"key": c, **m._asdict()} for c, m in kanji(db, rows, lang).items()],
            "words": [{"key": "|".join(p), **m._asdict()} for p, m in words(db, pairs, lang).items()],
            "sentences": [{"key": ja, **m._asdict()} for ja, m in sentences(db, texts, lang).items()]}
