"""Kamus Smart Classroom (docs/121). Kata dan arti Inggris dari JMdict (EDRDG, CC BY-SA 4.0), contoh dari Tatoeba.

Arti bahasa lain: arti Indonesia yang sudah ada di Vocabulary dipakai dulu, sisanya diterjemahkan AI dari arti Inggris dan
disimpan di dictionary_glosses. Arti Jerman, Prancis, Belanda, dan bahasa lain bawaan JMdict punya hak cipta terpisah, jadi
tidak pernah dipakai."""
import re
from functools import lru_cache

from sqlalchemy import or_, select, tuple_
from sqlalchemy.orm import Session

from app.ai.dictionary import BATCH, DICTIONARY_VERSION, SYSTEM, Glosses, prompt
from app.models import DictionaryGloss, User, VocabExample, Vocabulary
from app.models.enums import ContentOrigin
from app.services import furigana, meanings, vocab_ref
from app.services.romaji import to_romaji

LIMIT = 20
BOARD_LIMIT = 12
_JA = re.compile(r"[぀-ヿ㐀-鿿々]")
_KANJI = re.compile(r"[㐀-鿿々]")
_CONTENT = {"動詞", "形容詞", "形状詞", "副詞", "感動詞", "連体詞"}
# Kata yang muncul di hampir setiap kalimat tidak membantu di daftar "kata di papan ini"
_COMMON = {"為る", "する", "居る", "いる", "有る", "ある", "成る", "なる", "無い", "ない", "事", "こと", "物", "もの", "其の", "その",
           "此の", "この", "いう", "言う", "よう", "様", "くださる", "下さる"}
_COPULA = {"だ", "だっ", "だろう", "です", "でし", "でしょう", "な", "に", "で", "なら"}

Pair = tuple[str, str]


def _pair(e: dict) -> Pair:
    return (e["k"] or e["r"])[0], e["r"][0]


@lru_cache(maxsize=1)
def _english() -> list[tuple[int, str, list[str]]]:
    """(nomor entri, semua arti, arti tanpa keterangan dalam kurung dan tanpa "to")."""
    out = []
    for i, e in enumerate(vocab_ref._data()["entries"]):
        text = "; ".join(e["g"]).lower()
        out.append((i, text, [x.strip().removeprefix("to ") for x in re.sub(r"\([^)]*\)", "", text).split(";")]))
    return out


def _search_ja(q: str) -> list[dict]:
    d = vocab_ref._data()
    found = list(d["index"].get(q, []))
    near = sorted((k for k in d["index"] if k != q and k.startswith(q)), key=len)
    for k in near[:200]:
        found += [i for i in d["index"][k] if i not in found]
        if len(found) >= LIMIT:
            break
    return [d["entries"][i] for i in dict.fromkeys(found)][:LIMIT]


def _search_en(q: str) -> list[dict]:
    word = re.compile(rf"(?:^|[^a-z]){re.escape(q)}(?:$|[^a-z])")
    bare = q.removeprefix("to ")
    entries, hits = vocab_ref._data()["entries"], []
    for i, text, senses in _english():
        if q in text and word.search(text):
            rank = senses.index(bare) if bare in senses else 9
            hits.append((rank, 0 if entries[i]["c"] else 1, len(entries[i]["r"][0]), i))
    return [entries[i] for *_, i in sorted(hits)[:LIMIT]]


def _sentence_romaji(text: str) -> str:
    """Romaji per kata. Akhiran kata kerja disambung supaya mudah dibaca, partikel ditulis menurut bunyinya."""
    out: list[str] = []
    for m in furigana.morphemes(text):
        if m["pos"] in ("補助記号", "空白"):
            continue
        surface = m["surface"]
        kana = m["reading"] if _KANJI.search(surface) else surface
        if m["pos"] == "助詞":
            kana = {"は": "わ", "へ": "え", "を": "お"}.get(surface, kana)
        ending = (m["pos"] == "助動詞" and surface not in _COPULA) or m["pos"] == "接尾辞" or (m["pos2"] == "接続助詞" and surface in ("て", "で", "ば"))
        if out and ending:
            out[-1] += kana
        else:
            out.append(kana)
    kana = " ".join(out).replace("わたくし", "わたし").replace("にっぽんにん", "にほんじん").replace("にっぽん", "にほん")
    return " ".join(to_romaji(x) for x in kana.split(" "))


def _words(db: Session, pairs: list[Pair], lang: str) -> list[dict]:
    """Isi kartu untuk pasangan (kata, bacaan), urutannya dipertahankan."""
    pairs = list(dict.fromkeys(pairs))
    if not pairs:
        return []
    known = {(v.lemma, v.reading): v for v in db.scalars(select(Vocabulary).where(tuple_(Vocabulary.lemma, Vocabulary.reading).in_(pairs)))}
    examples: dict = {}
    for x in db.scalars(select(VocabExample).where(VocabExample.vocabulary_id.in_([v.id for v in known.values()])).order_by(VocabExample.position)):
        examples.setdefault(x.vocabulary_id, x)
    glosses = {(g.word, g.reading): g for g in db.scalars(select(DictionaryGloss).where(
        DictionaryGloss.lang == lang, tuple_(DictionaryGloss.word, DictionaryGloss.reading).in_(pairs)))}
    told = meanings.sentences(db, [x.sentence_ja for x in examples.values()], lang)
    out = []
    for pair in pairs:
        entry, v, g = vocab_ref.best(*pair), known.get(pair), glosses.get(pair)
        if not entry and not v:
            continue
        en = list(v.meanings_en if v else entry["g"])[:3]
        x = examples.get(v.id) if v else None
        meaning, ai = (g.meaning, g.checked_at is None) if g else (None, False)
        tr, tr_ai = (g.example, True) if g and g.example else (None, False)
        if x and x.sentence_ja in told:
            tr, tr_ai = told[x.sentence_ja]
        if lang == "en":
            meaning, ai, tr, tr_ai = "; ".join(en), False, x.translation_en if x else None, False
        elif lang == "id":
            if v and v.meaning_id:
                meaning, ai = v.meaning_id, v.meaning_id_origin == ContentOrigin.AI_GENERATED
            if x and x.translation_id:
                tr, tr_ai = x.translation_id, x.translation_id_origin == ContentOrigin.AI_GENERATED
        out.append({
            "word": pair[0], "reading": pair[1], "romaji": to_romaji(pair[1]),
            "pos": (v.part_of_speech if v else None) or (entry["p"][0] if entry and entry["p"] else "other"),
            "en": en, "meaning": meaning, "ai": bool(ai or tr_ai),
            "example": {"ja": x.sentence_ja, "romaji": _sentence_romaji(x.sentence_ja), "en": x.translation_en, "translation": tr} if x else None,
        })
    return out


def search(db: Session, q: str, lang: str) -> list[dict]:
    q = q.strip().lower()
    if not q:
        return []
    if _JA.search(q):
        return _words(db, [_pair(e) for e in _search_ja(q)], lang)
    like = f"%{q.replace('%', '').replace('_', '')}%"
    own: list[Pair] = []
    if lang not in ("en", "ja"):
        own = [(g.word, g.reading) for g in db.scalars(select(DictionaryGloss).where(
            DictionaryGloss.lang == lang, DictionaryGloss.meaning.ilike(like)).limit(LIMIT))]
    # Romaji hanya dicocokkan utuh atau dari depan, supaya "to eat" tidak tertukar dengan bunyi lain
    cond = [Vocabulary.romaji.ilike(like[1:])]
    if lang == "id":
        cond.append(Vocabulary.meaning_id.ilike(like))
    own += [(v.lemma, v.reading) for v in db.scalars(select(Vocabulary).where(or_(*cond)).order_by(
        Vocabulary.romaji != q, Vocabulary.jlpt_level.desc(), Vocabulary.position).limit(LIMIT))]
    english = [_pair(e) for e in _search_en(q)] if q.isascii() and len(q) > 1 else []
    exact = {p for p in own if to_romaji(p[1]) == q}
    ranked = [p for p in own if p in exact] + (english + own if lang == "en" else own + english)
    return _words(db, list(dict.fromkeys(ranked))[:LIMIT], lang)


def _hinted(word: str, english: str) -> Pair | None:
    """Kata kana yang bunyinya sama dipilih menurut arti di pelajarannya. Tidak ada yang cocok = kata yang paling umum."""
    d = vocab_ref._data()
    entries = [d["entries"][i] for i in d["index"].get(word, [])]
    first = re.split(r"[/,;]", english.lower())[0].strip().removeprefix("a ").removeprefix("to ")
    e = entries[0] if entries else None
    for want in dict.fromkeys((first, first.split(" ")[-1])):  # "dried seaweed", lalu "seaweed"
        hit = re.compile(rf"(?:^|[^a-z]){re.escape(want)}(?:$|[^a-z])")
        match = next((x for x in entries if hit.search("; ".join(x["g"]).lower())), None)
        if want and match:
            e = match
            break
    return (_pair(e)[0], word if word in e["r"] else e["r"][0]) if e else None


def on_board(db: Session, text: str, lang: str, hints: dict[str, str] | None = None) -> list[dict]:
    """Kata isi yang tertulis di papan, sesuai urutan munculnya. Kata yang artinya sudah diketahui (hints) didahulukan."""
    index = vocab_ref._data()["index"]
    pairs: list[Pair] = [p for p in (_hinted(w, en) for w, en in (hints or {}).items()) if p]
    for w in sorted(hints or {}, key=len, reverse=True):
        text = text.replace(w, "\n")
    ms = furigana.morphemes(text)
    i = 0
    while i < len(ms) and len(set(pairs)) < BOARD_LIMIT:
        m = ms[i]
        i += 1
        word, reading = m["lemma"], m["reading"] if m["lemma"] == m["surface"] else None
        if m["pos"] == "名詞" and i < len(ms) and ms[i]["pos"] in ("名詞", "接尾辞") and m["surface"] + ms[i]["surface"] in index:
            word, reading = m["surface"] + ms[i]["surface"], m["reading"] + ms[i]["reading"]  # 図書 + 館
            i += 1
        content = m["pos"] in _CONTENT or (m["pos"] == "名詞" and m["pos2"] in ("普通名詞", "固有名詞"))
        if not content or word in _COMMON or not _JA.search(word) or (len(word) == 1 and not _KANJI.search(word)):
            continue
        reading = reading or furigana.reading_of(word)
        e = vocab_ref.best(word, reading) or vocab_ref.best(word)
        if e:
            pairs.append((word, reading if reading in e["r"] and reading != "にっぽん" else e["r"][0]))
    return _words(db, pairs, lang)


def translate(db: Session, user: User, pairs: list[Pair], lang: str) -> list[dict]:
    """Lengkapi arti yang belum ada (sekali panggil AI untuk paling banyak BATCH kata), lalu kembalikan kartunya."""
    from app.services.ai_service import _call
    words = _words(db, pairs[:BATCH], lang)
    missing = [w for w in words if not w["meaning"] or (w["example"] and not w["example"]["translation"] and lang != "ja")]
    if lang == "en" or not missing:
        return words
    res, usage = _call(db, user, system=SYSTEM, content=prompt(missing, lang), schema=Glosses, prompt_version=DICTIONARY_VERSION, purpose="dictionary")
    have = {(g.word, g.reading): g for g in db.scalars(select(DictionaryGloss).where(
        DictionaryGloss.lang == lang, tuple_(DictionaryGloss.word, DictionaryGloss.reading).in_([(w["word"], w["reading"]) for w in missing])))}
    for item in res.items:
        if not 0 <= item.index < len(missing) or not item.meaning.strip():
            continue
        w = missing[item.index]
        pair = (w["word"], w["reading"])
        g = have.get(pair)
        if g is None:
            g = have[pair] = DictionaryGloss(word=pair[0], reading=pair[1], lang=lang, meaning=item.meaning.strip()[:1000], llm_model=usage.model)
            db.add(g)
        if w["example"] and not w["example"]["translation"] and lang != "ja" and item.example.strip():
            g.example = item.example.strip()[:1000]
    db.flush()
    return _words(db, pairs[:BATCH], lang)
