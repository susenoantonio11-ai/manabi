"""Arti dari AI diperiksa akun official (docs/183).

Arti tersimpan di beberapa tabel (docs/169). Satu arti di sini = satu teks Jepang di satu bahasa, dikumpulkan dari semua tabel itu.
Yang disetujui atau dibetulkan ditulis kembali ke semua tempatnya, jadi tanda "perlu dicek" hilang untuk semua siswa dan AI tidak menulisnya lagi.
Arti dari sumber (origin source) dan kata milik siswa tidak pernah disentuh."""
from datetime import UTC, datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import AITextResult, DictionaryGloss, Kanji, KanjiExample, KanjiMeaning, User, VocabExample, VocabSet, Vocabulary
from app.models.enums import ContentOrigin
from app.schemas.meaning_check import CheckIn, CheckOut, MeaningCell, MeaningIn, MeaningItem, MeaningOverview, MeaningPage
from app.services import audit, meanings

# Urutan (pick) sama dengan yang dilihat siswa: arti di Kanji Library dan Vocabulary dulu, baru hasil terjemahan.
_ROWS = """
WITH vocab AS (
    SELECT v.id, v.lemma, v.reading, v.meaning_id, v.meaning_id_origin, v.jlpt_level FROM vocabulary v LEFT JOIN vocab_sets s ON s.id = v.set_id WHERE s.owner_id IS NULL
), words AS (
    SELECT lemma, reading, max(jlpt_level) AS level, bool_or(coalesce(meaning_id, '') <> '') AS own FROM vocab GROUP BY lemma, reading
), sentences AS (
    SELECT ja, max(level) AS level FROM (
        SELECT x.sentence_ja AS ja, v.jlpt_level AS level FROM vocab_examples x JOIN vocab v ON v.id = x.vocabulary_id
        UNION ALL SELECT x.text_ja, k.jlpt_level FROM kanji_examples x JOIN kanji k ON k.id = x.kanji_id WHERE x.kind = 'sentence') t GROUP BY ja
), entries AS (
    SELECT 'kanji' AS kind, k.character AS ja, '' AS reading, 'id' AS lang, k.meaning_id AS text, k.meaning_id_origin AS origin, k.jlpt_level AS level, 1 AS pick
      FROM kanji k WHERE k.origin = 'source' AND k.meaning_id <> ''
    UNION ALL
    SELECT 'kanji', k.character, '', m.lang, m.meaning, m.origin, k.jlpt_level, 1 + m.position
      FROM kanji_meanings m JOIN kanji k ON k.id = m.kanji_id
     WHERE k.origin = 'source' AND m.lang <> 'en' AND NOT (m.lang = 'id' AND coalesce(k.meaning_id, '') <> '')
    UNION ALL
    SELECT 'word', lemma, reading, 'id', meaning_id, meaning_id_origin, jlpt_level, 1 FROM vocab WHERE meaning_id <> ''
    UNION ALL
    SELECT 'word', text_ja, coalesce(nullif(reading, ''), text_ja), 'id', meaning_id, meaning_id_origin, vocab_jlpt_level, 2
      FROM kanji_examples WHERE kind = 'word' AND meaning_id <> ''
    UNION ALL
    SELECT 'word', g.word, g.reading, g.lang, g.meaning, CASE WHEN g.checked_at IS NULL THEN 'ai_generated' ELSE 'user' END,
           w.level, 3
      FROM dictionary_glosses g LEFT JOIN words w ON w.lemma = g.word AND w.reading = g.reading
     WHERE NOT (g.lang = 'id' AND coalesce(w.own, false))
    UNION ALL
    SELECT 'sentence', x.sentence_ja, '', 'id', x.translation_id, x.translation_id_origin, v.jlpt_level, 1
      FROM vocab_examples x JOIN vocab v ON v.id = x.vocabulary_id WHERE x.translation_id <> ''
    UNION ALL
    SELECT 'sentence', x.text_ja, '', 'id', x.meaning_id, x.meaning_id_origin, k.jlpt_level, 2
      FROM kanji_examples x JOIN kanji k ON k.id = x.kanji_id WHERE x.kind = 'sentence' AND x.meaning_id <> ''
    UNION ALL
    SELECT 'sentence', r.content->>'ja', '', r.lang, r.content->>'text', CASE WHEN r.content ? 'checked' THEN 'user' ELSE 'ai_generated' END,
           s.level, 3
      FROM ai_text_results r LEFT JOIN sentences s ON s.ja = r.content->>'ja' WHERE r.kind = 'example_sentence' AND r.content ? 'ja'
    UNION ALL
    SELECT 'sentence', e.sentence_ja, '', g.lang, g.example, 'ai_generated', v.jlpt_level, 4
      FROM dictionary_glosses g JOIN vocab v ON v.lemma = g.word AND v.reading = g.reading
      CROSS JOIN LATERAL (SELECT sentence_ja FROM vocab_examples x WHERE x.vocabulary_id = v.id ORDER BY x.position LIMIT 1) e
     WHERE g.example <> ''
), items AS (
    SELECT kind, ja, reading, lang, (array_agg(text ORDER BY origin = 'ai_generated', pick))[1] AS text, coalesce(max(level), 0) AS level,
           bool_or(origin = 'ai_generated') AS open, bool_or(origin = 'user') AS done
      FROM entries GROUP BY kind, ja, reading, lang
)"""
_LIST = """ FROM items WHERE lang = :lang AND kind = :kind AND (CAST(:level AS int) IS NULL OR level = :level)
    AND (CASE WHEN :done THEN done AND NOT open ELSE open END)
    AND (CAST(:q AS text) IS NULL OR ja ILIKE :q OR reading ILIKE :q OR text ILIKE :q)"""


def waiting(db: Session) -> int:
    """Semua arti yang masih tulisan AI, di semua bahasa."""
    return db.scalar(sa.text(_ROWS + " SELECT count(*) FROM items WHERE open")) or 0


def overview(db: Session, lang: str) -> MeaningOverview:
    rows = db.execute(sa.text(_ROWS + """ SELECT lang, kind, level, count(*) FILTER (WHERE open) AS open, count(*) FILTER (WHERE done AND NOT open) AS done
        FROM items GROUP BY lang, kind, level ORDER BY level DESC""")).all()
    langs: dict[str, int] = {}
    for r in rows:
        langs[r.lang] = langs.get(r.lang, 0) + r.open
    return MeaningOverview(langs=langs, cells=[MeaningCell(kind=r.kind, level=r.level, open=r.open, done=r.done) for r in rows if r.lang == lang and (r.open or r.done)])


def page(db: Session, lang: str, kind: str, level: int | None, done: bool, q: str, offset: int, limit: int) -> MeaningPage:
    find = q.strip().replace("\\", "").replace("%", "").replace("_", "")
    args = {"lang": lang, "kind": kind, "level": level, "done": done, "q": f"%{find}%" if find else None}
    total = db.scalar(sa.text(_ROWS + " SELECT count(*)" + _LIST), args) or 0
    rows = db.execute(sa.text(_ROWS + " SELECT kind, ja, reading, level, text" + _LIST + " ORDER BY level DESC, ja, reading OFFSET :offset LIMIT :limit"),
                      {**args, "offset": offset, "limit": limit}).all()
    if kind == "kanji":
        en = {(c, ""): ", ".join(m[:4]) for c, m in db.execute(sa.select(Kanji.character, Kanji.meanings_en).where(
            Kanji.origin == ContentOrigin.SOURCE, Kanji.character.in_([r.ja for r in rows])))}
    elif kind == "word":
        en = meanings.english_words(db, [(r.ja, r.reading) for r in rows]) if rows else {}
    else:
        en = {(ja, ""): text for ja, text in meanings.english_sentences(db, [r.ja for r in rows]).items()}
    return MeaningPage(total=total, items=[MeaningItem.model_validate(r).model_copy(update={"english": en.get((r.ja, r.reading))}) for r in rows])


def _own(origin):
    """Arti dari sumber tidak pernah ditimpa."""
    return origin.is_distinct_from(ContentOrigin.SOURCE)


def _save(db: Session, x: MeaningIn, lang: str) -> None:
    user, now = ContentOrigin.USER, datetime.now(UTC)
    if x.kind == "kanji":
        for k in db.scalars(sa.select(Kanji).where(Kanji.character == x.ja, Kanji.origin == ContentOrigin.SOURCE)):
            if lang == "id" and k.meaning_id_origin != ContentOrigin.SOURCE:
                k.meaning_id, k.meaning_id_origin = x.text, user
            db.execute(sa.delete(KanjiMeaning).where(KanjiMeaning.kanji_id == k.id, KanjiMeaning.lang == lang, _own(KanjiMeaning.origin)))
            db.execute(insert(KanjiMeaning).values(kanji_id=k.id, lang=lang, meaning=x.text, position=1, origin=user).on_conflict_do_nothing())
    elif x.kind == "word":
        if lang == "id":
            shared = sa.or_(Vocabulary.set_id.is_(None), Vocabulary.set_id.in_(sa.select(VocabSet.id).where(VocabSet.owner_id.is_(None))))
            db.execute(sa.update(Vocabulary).where(Vocabulary.lemma == x.ja, Vocabulary.reading == x.reading, Vocabulary.meaning_id != "", shared,
                                                   _own(Vocabulary.meaning_id_origin)).values(meaning_id=x.text, meaning_id_origin=user))
            db.execute(sa.update(KanjiExample).where(
                KanjiExample.kind == "word", KanjiExample.text_ja == x.ja, KanjiExample.meaning_id != "", _own(KanjiExample.meaning_id_origin),
                sa.func.coalesce(sa.func.nullif(KanjiExample.reading, ""), KanjiExample.text_ja) == x.reading).values(meaning_id=x.text, meaning_id_origin=user))
        db.execute(insert(DictionaryGloss).values(word=x.ja, reading=x.reading, lang=lang, meaning=x.text, checked_at=now)
                   .on_conflict_do_update(constraint="uq_dictionary_glosses_word_reading_lang", set_={"meaning": x.text, "checked_at": now}))
    else:
        if lang == "id":
            db.execute(sa.update(VocabExample).where(VocabExample.sentence_ja == x.ja, VocabExample.translation_id != "", _own(VocabExample.translation_id_origin))
                       .values(translation_id=x.text, translation_id_origin=user))
            db.execute(sa.update(KanjiExample).where(KanjiExample.kind == "sentence", KanjiExample.text_ja == x.ja, KanjiExample.meaning_id != "",
                                                     _own(KanjiExample.meaning_id_origin)).values(meaning_id=x.text, meaning_id_origin=user))
        content = {"text": x.text, "ja": x.ja, "checked": True}
        db.execute(insert(AITextResult).values(key=meanings.sentence_key(x.ja, lang), kind=meanings.SENTENCE, lang=lang, content=content)
                   .on_conflict_do_update(index_elements=[AITextResult.key], set_={"content": content}))
        # Kamus membaca terjemahan kalimat dari tempat yang sama, salinannya di arti kata tidak dipakai lagi
        first = sa.select(VocabExample.sentence_ja).where(VocabExample.vocabulary_id == Vocabulary.id).order_by(VocabExample.position).limit(1).scalar_subquery()
        db.execute(sa.update(DictionaryGloss).where(DictionaryGloss.lang == lang, DictionaryGloss.example.is_not(None), sa.tuple_(
            DictionaryGloss.word, DictionaryGloss.reading).in_(sa.select(Vocabulary.lemma, Vocabulary.reading).where(first == x.ja))).values(example=None)
            .execution_options(synchronize_session=False))


def check(db: Session, admin: User, body: CheckIn) -> CheckOut:
    """Simpan yang dinyatakan benar atau dibetulkan. Hanya arti yang memang ada di daftar, dan masih sama dengan yang dilihat pemeriksa."""
    now = {(r.kind, r.ja, r.reading): r.text for r in db.execute(
        sa.text(_ROWS + " SELECT kind, ja, reading, text FROM items WHERE lang = :lang AND ja = ANY(:ja)"), {"lang": body.lang, "ja": [x.ja for x in body.items]})}
    good = [x for x in body.items if now.get((x.kind, x.ja, x.reading)) == x.was]
    for x in good:
        _save(db, x, body.lang)
    if good:
        audit.record(db, "meanings.checked", admin.id, "meaning", None, meta={
            "lang": body.lang, "items": [{"kind": x.kind, "ja": x.ja[:80], **({"was": x.was[:200], "text": x.text[:200]} if x.text != x.was else {})} for x in good]})
    db.flush()
    return CheckOut(checked=len(good), changed=len(body.items) - len(good))
