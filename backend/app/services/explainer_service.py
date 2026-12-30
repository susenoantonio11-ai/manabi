"""Video pembahasan マナビ先生 (docs/60): susun materi, tulis naskah lewat AI sekali, periksa, setujui, putar.

Alur: generate (admin) -> generating -> review -> approved (tayang ke siswa) atau rejected. Admin yang menyimpan
perubahan pada naskah tayang sekaligus menyetujuinya, jadi siswa langsung melihat versi baru (user 2026-12-22). Kunci jawaban selalu diambil dari Question Bank: naskah yang jawabannya
berbeda tidak bisa disetujui, dan naskah tayang disembunyikan bila kunci di Question Bank berubah."""
import hashlib
import json
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.explainer import EXPLAINER_PROMPT_VERSION, EXPLAINER_SYSTEM, ExplainerScript, explainer_prompt
from app.models import (
    ChoukaiQuestion, ExplainerVideo, GrammarPattern, Kanji, KanjiExample, KanjiMeaning, LessonBoard, LessonExplainer, LessonTopic, PatternTip, Question,
    ReadingPassage, User, VocabExample, Vocabulary,
)
from app.models.content import question_grammar, question_vocabulary
from app.models.enums import AnswerOrigin, VerificationStatus
from app.schemas.explainer import MAX_SCENES, AdminItem, AdminOut, GenerateIn, Issue, MaterialIn, PlayerOut, SceneIn, WatchableOut
from app.services import audit, board_script, furigana, pattern_tips, speech
from app.services.explainer_frame import FIXED, body, fixed, framed
from app.services.question_service import visible_clause
from app.services.underline import plain
from app.services.vocab_ref import POS_LABEL

log = logging.getLogger("app.explainer")
GENERATE_TIMEOUT = timedelta(minutes=25)
TOPIC_KINDS = ("vocabulary", "reading", "listening", "kana", "conversation")
MAX_SECONDS = 600  # batas lama satu video (user 2026-12-22)
MAX_QUESTIONS = 3
MAX_PASSAGE_QUESTIONS = 6
MAX_EXAMPLES = 6
_SLOT = re.compile(r"[＿_]*[★☆][＿_]*|[＿_]+")
_BLANKS = re.compile(rf"(?:{_SLOT.pattern})(?:[\s　]*(?:{_SLOT.pattern}))+")
_KANA = re.compile(r"[\u3040-\u309f]")
_KANJI = re.compile(r"[\u3400-\u9fff]")
_JA_SPACED = re.compile(r"(?<=[\u3040-\u30ff\u3400-\u9fff]) (?=[\u3040-\u30ff\u3400-\u9fff])")
_JA_LATIN = re.compile(r"(?<![A-Za-z])[a-z]{3,}(?![A-Za-z])")
_DOUBLE = re.compile(r"\b([a-z]+) \1\b", re.I)
_JA_RUN = re.compile(r"[\u3040-\u30ff\u3400-\u9fff々〆ー、。]{8,}")


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def _tok(text: str | None) -> list[dict]:
    try:
        return furigana.tokens(text)
    except Exception:  # noqa: BLE001 - furigana gagal tidak boleh menggagalkan naskah
        return [{"s": text, "r": None}] if text else []


# ------------------------------------------------------------------ materi

def _arrange(stem: str, options: int) -> dict | None:
    """Soal susun kalimat (★): posisi slot bintang dan teks sebelum/sesudah slot. None bila bukan tipe ini."""
    m = _BLANKS.search(stem)
    if not m:
        return None
    slots = _SLOT.findall(m.group())
    stars = [i for i, s in enumerate(slots) if "★" in s or "☆" in s]
    if len(stars) != 1 or len(slots) != options:
        return None
    return {"slots": len(slots), "star": stars[0] + 1, "before": _tok(stem[:m.start()].strip()),
            "after": _tok(stem[m.end():].strip())}


def _question_dict(qid: str | None, code: str | None, prompt: str | None, stem: str, passage: str | None,
                   options: list[str], answer: int, verified: bool) -> dict:
    return {"id": qid, "code": code, "prompt": prompt, "stem": stem, "stem_tokens": _tok(stem),
            "passage": passage, "passage_tokens": _tok(passage) if passage else [],
            "options": [{"text": o, "tokens": _tok(o)} for o in options], "answer": answer,
            "answer_verified": verified, "arrange": _arrange(stem, len(options))}


def _from_question(db: Session, q: Question) -> dict | None:
    opts = sorted(q.options, key=lambda o: o.position)
    answer = next((i for i, o in enumerate(opts, 1) if o.is_correct), None)
    if answer is None:
        return None
    passage = plain(q.effective_passage_ja)
    if not passage and q.choukai_question_id:
        cq = db.get(ChoukaiQuestion, q.choukai_question_id)
        passage = cq.question_text if cq else None
    return _question_dict(
        str(q.id), q.code, plain(q.prompt_ja), plain(q.stem_ja) or "", passage, [plain(o.text_ja) or "" for o in opts], answer,
        q.answer_origin in (AnswerOrigin.SOURCE_DOCUMENT, AnswerOrigin.USER_VERIFIED))


def _uuid(raw: str) -> uuid.UUID:
    try:
        return uuid.UUID(raw)
    except ValueError as e:
        raise _err(422, "invalid_target", "Materi tidak dikenali") from e


def _base(kind: str, title: str, level: str | None = None) -> dict:
    return {"kind": kind, "title": title, "level": level, "heading": title, "heading_tokens": _tok(title), "reading": None,
            "meaning": {"id": "", "en": ""}, "formation": None, "facts": [], "text": "", "examples": [], "similar": [],
            "questions": []}


def _grammar(db: Session, user: User, gid: uuid.UUID) -> dict:
    from app.services.grammar_service import get_visible, is_draft
    g: GrammarPattern = get_visible(db, user, gid)
    s = _base("grammar", g.pattern, f"N{g.jlpt_level}")
    s["reading"] = g.reading if g.reading and g.reading != g.pattern else None
    s["meaning"] = {"id": g.meaning_id or "", "en": g.meaning_en or ""}
    s["formation"] = g.formation or None
    facts = [("Penjelasan", g.explanation_id), ("Explanation", g.explanation_en), ("Sambungan", g.connections),
             ("Nuansa", g.nuance), ("Catatan pemakaian", g.usage_notes), ("Tingkat kesopanan", g.formality),
             ("Kesalahan umum", g.common_mistakes), ("Tips ujian", g.exam_tips)]
    s["facts"] = [{"label": a, "text": b} for a, b in facts if b]
    s["examples"] = [{"ja": x["ja"], "tokens": _tok(x["ja"]), "id": x.get("id") or "", "en": x.get("en") or ""}
                     for x in (g.examples or [])[:MAX_EXAMPLES] if x.get("ja")]
    s["similar"] = [{"pattern": x["pattern"], "difference_id": x.get("difference_id") or ""}
                    for x in (g.similar or [])[:3] if x.get("pattern")]
    s["questions"] = _linked_questions(db, user, question_grammar, question_grammar.c.grammar_id == g.id)
    s["ai_written"] = is_draft(g) and "ai_generated" in (g.field_origin or {}).values()
    return s


def _linked_questions(db: Session, user: User, link, cond) -> list[dict]:
    qs = db.scalars(select(Question).join(link, link.c.question_id == Question.id).where(cond, visible_clause(user.id))
                    .order_by(Question.created_at).limit(40)).all()
    built = [x for x in (_from_question(db, q) for q in qs) if x]
    built.sort(key=lambda x: not x["answer_verified"])  # kunci yang sudah pasti didahulukan
    return built[:MAX_QUESTIONS]


def _question(db: Session, user: User, qid: uuid.UUID | None, choukai_id: uuid.UUID | None = None) -> dict:
    cond = Question.id == qid if qid else Question.choukai_question_id == choukai_id
    q = db.scalar(select(Question).where(cond, visible_clause(user.id)).limit(1))
    if q is None:
        raise _err(404, "not_found", "Soal ini belum ada di Question Bank")
    d = _from_question(db, q)
    if d is None:
        raise _err(409, "answer_missing", "Soal ini belum punya kunci jawaban di Question Bank. Isi kuncinya dulu.")
    s = _base("question", q.code)
    # Siswa melihat pola yang diuji di papan pembuka, kode soal hanya untuk daftar naskah admin
    s["heading"] = q.grammar_patterns[0].pattern if q.grammar_patterns else "問題の解説"
    s["heading_tokens"] = _tok(s["heading"])
    s["questions"] = [d]
    s["examples"] = []
    for g in q.grammar_patterns:
        s["facts"].append({"label": f"Pola {g.pattern}", "text": f"{g.meaning_id} Rumus: {g.formation}"})
    from app.models import QuestionExplanation
    from app.models.enums import ExplanationKind
    for e in db.scalars(select(QuestionExplanation).where(QuestionExplanation.question_id == q.id,
                                                          QuestionExplanation.kind != ExplanationKind.FURIGANA)):
        raw = e.content.get("text") if isinstance(e.content, dict) else None
        if isinstance(raw, str) and raw.strip():
            s["facts"].append({"label": f"Pengayaan tersimpan ({e.kind.value})", "text": raw[:1500]})
    return s


def _kanji(db: Session, char: str) -> dict:
    kj = db.scalar(select(Kanji).where(Kanji.character == char))
    if kj is None:
        raise _err(404, "not_found", "Kanji ini belum ada di Kanji Library")
    s = _base("kanji", kj.character, f"N{kj.jlpt_level}" if kj.jlpt_level else None)
    en = ", ".join(kj.meanings_en or []) or ", ".join(db.scalars(
        select(KanjiMeaning.meaning).where(KanjiMeaning.kanji_id == kj.id, KanjiMeaning.lang == "en")
        .order_by(KanjiMeaning.position)))
    s["meaning"] = {"id": kj.meaning_id or "", "en": en}
    s["facts"] = [{"label": a, "text": b} for a, b in [
        ("On", "、".join(kj.onyomi or [])), ("Kun", "、".join(kj.kunyomi or [])),
        ("Jumlah goresan", str(kj.stroke_count or "")), ("Radikal", kj.radical or "")] if b]
    s["examples"] = [{"ja": x.text_ja, "tokens": [{"s": x.text_ja, "r": x.reading}] if x.kind == "word" and x.reading else _tok(x.text_ja),
                      "id": x.meaning_id or "", "en": x.meaning_en or ""}
                     for x in db.scalars(select(KanjiExample).where(KanjiExample.kanji_id == kj.id)
                                         .order_by(KanjiExample.kind.desc(), KanjiExample.position).limit(MAX_EXAMPLES))]
    return s


def _vocab(db: Session, user: User, vid: uuid.UUID) -> dict:
    v = db.get(Vocabulary, vid)
    if v is None:
        raise _err(404, "not_found", "Kosakata tidak ditemukan")
    s = _base("vocabulary", v.lemma, f"N{v.jlpt_level}" if v.jlpt_level else None)
    if v.reading and v.reading != v.lemma:
        s["reading"] = v.reading
        s["heading_tokens"] = [{"s": v.lemma, "r": v.reading}]
    s["meaning"] = {"id": v.meaning_id or "", "en": ", ".join(v.meanings_en or [])}
    s["facts"] = [{"label": "Kelas kata", "text": POS_LABEL.get(v.part_of_speech, v.part_of_speech)}] if v.part_of_speech else []
    s["examples"] = [{"ja": x.sentence_ja, "tokens": _tok(x.sentence_ja), "id": x.translation_id or "", "en": x.translation_en or ""}
                     for x in db.scalars(select(VocabExample).where(VocabExample.vocabulary_id == v.id).order_by(VocabExample.position).limit(MAX_EXAMPLES))]
    s["questions"] = _linked_questions(db, user, question_vocabulary, question_vocabulary.c.vocabulary_id == v.id)
    return s


def _passage(db: Session, user: User, pid: uuid.UUID) -> dict:
    p = db.get(ReadingPassage, pid)
    qs = list(db.scalars(select(Question).where(Question.passage_id == pid, visible_clause(user.id)).order_by(Question.question_order, Question.code)))
    if p is None or p.deleted_at is not None or not qs:
        raise _err(404, "not_found", "Bacaan ini belum ada di Question Bank")
    text = (plain(p.passage_text) or "").strip()
    first = text.splitlines()[0].strip() if text else ""
    title = p.title or (first if len(first) <= 40 else f"{first[:40]}…") or "読解"
    s = _base("reading", title, f"N{p.jlpt_level}" if p.jlpt_level else None)
    s["text"] = text
    s["questions"] = [x for x in (_from_question(db, q) for q in qs) if x][:MAX_PASSAGE_QUESTIONS]
    return s


def _topic(db: Session, tid: uuid.UUID) -> dict:
    from app.services.lesson_material import get, level_label
    t = get(db, tid)
    s = _base(t.kind, t.title, level_label(t.program, t.jlpt_level))
    s["meaning"] = {"id": t.meaning_id, "en": t.meaning_en}
    s["text"] = t.text_ja
    s["facts"] = [{"label": a, "text": b} for a, b in (("Terjemahan", t.translation_id), ("Translation", t.translation_en)) if b]
    s["examples"] = [{**i, "tokens": _tok(i["ja"])} for i in t.items]
    s["ai_written"] = bool(t.ai_fields)
    return s


def _material(kind: str, m: MaterialIn | None) -> dict:
    if m is None:
        raise _err(422, "material_required", "Isi pelajaran belum dikirim")
    s = _base(kind, m.title, m.level)
    s["text"] = m.text.strip()
    s["formation"] = m.formation or None
    if m.meaning:
        s["meaning"] = {"id": m.meaning.id, "en": m.meaning.en}
    s["examples"] = [{**x.model_dump(), "tokens": _tok(x.ja)} for x in m.examples]
    for q in m.questions[:MAX_QUESTIONS]:
        if q.answer > len(q.options):
            raise _err(422, "invalid_answer", "Kunci jawaban berada di luar pilihan")
        s["questions"].append(_question_dict(None, None, None, q.stem, None, q.options, q.answer, True))
    return s


def build_source(db: Session, user: User, key: str, material: MaterialIn | None = None, *, allow_empty: bool = False) -> dict:
    """allow_empty: materi yang baru berupa judul tetap bisa dipakai. Isinya datang dari video HeyGen, atau dilengkapi AI sebelum
    naskahnya ditulis (lesson_fill.py). Soal dan bacaan tidak pernah boleh kosong."""
    kind, _, ref = key.partition(":")
    if kind == "grammar":
        s = _grammar(db, user, _uuid(ref))
    elif kind == "question":
        s = _question(db, user, _uuid(ref))
    elif kind == "choukai":
        s = _question(db, user, None, _uuid(ref))
    elif kind == "kanji":
        s = _kanji(db, ref)
    elif kind == "vocab":
        s = _vocab(db, user, _uuid(ref))
    elif kind == "passage":
        s = _passage(db, user, _uuid(ref))
    elif kind == "topic":
        s = _topic(db, _uuid(ref))
    else:
        s = _material(kind, material)
    if not (s["examples"] or s["questions"] or s["text"] or s["facts"] or (kind not in ("question", "choukai", "passage") and allow_empty) or (kind in ("grammar", "vocab") and any(s["meaning"].values()))):
        raise _err(409, "material_empty", "Materi ini belum punya contoh, soal, atau teks untuk dibahas")
    s["tip"] = pattern_tips.live(db, [key]).get(key)
    return s


AI_WRITTEN = "Isi materi ini ditulis AI tanpa buku atau berkas sumber, jadi bisa keliru. Periksa arti, rumus, dan contohnya sebelum menyetujui."


NO_KOTSU = "Pola ini belum punya コツ yang disetujui, jadi bagian コツ belum tampil di papan. Isi dan setujui di kartu コツ di halaman ini."


def _tipped(source: dict, tip: dict | None) -> dict:
    """Salinan materi di naskah dan video selalu memakai コツ yang berlaku sekarang (docs/153), bukan yang tersimpan saat dibuat."""
    return {**source, "tip": tip}


def source_warnings(s: dict) -> list[str]:
    out = [AI_WRITTEN] if s.get("ai_written") else []
    empty = "Isi materi ini masih kosong. AI mengisinya saat naskah ditulis. Pada video yang diunggah, isinya diambil dari ucapan video."
    if s["kind"] == "grammar" and not (s["meaning"]["id"] or s["examples"]):
        return [empty]
    if s["kind"] in TOPIC_KINDS and not (s["text"] or s["examples"] or s["questions"] or any(s["meaning"].values())):
        return [empty]
    if not s["questions"] and s["kind"] not in ("listening", "kana", "conversation"):
        out.append("Belum ada soal Question Bank yang berkunci untuk materi ini, jadi naskah hanya membahas materi.")
    if any(not q["answer_verified"] for q in s["questions"]):
        out.append("Ada soal yang kuncinya belum diverifikasi di Question Bank. Periksa kuncinya sebelum menyetujui.")
    if not s["examples"] and s["kind"] in ("grammar", "kanji"):
        out.append("Materi ini belum punya contoh kalimat.")
    return out


def _hash(s: dict) -> str:
    core = {k: s[k] for k in ("title", "reading", "meaning", "formation", "facts", "text", "similar")}
    core["examples"] = [x["ja"] for x in s["examples"]]
    core["questions"] = [[q["stem"], [o["text"] for o in q["options"]], q["answer"]] for q in s["questions"]]
    return hashlib.sha256(json.dumps(core, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def material_text(s: dict) -> str:
    """Materi dalam teks ringkas untuk AI (tanpa furigana agar hemat token)."""
    lines = [f"JUDUL: {s['title']}" + (f" ({s['level']})" if s["level"] else "")]
    if s["reading"]:
        lines.append(f"Bacaan: {s['reading']}")
    if s["meaning"]["id"] or s["meaning"]["en"]:
        lines.append(f"Arti: {s['meaning']['id']} | {s['meaning']['en']}")
    if s["formation"]:
        lines.append(f"Rumus: {s['formation']}")
    lines += [f"{f['label']}: {f['text']}" for f in s["facts"]]
    if tip := s.get("tip"):
        lines.append("KOTSU: " + " | ".join(tip[k] for k in ("id", "en", "ja") if tip[k]))
    if s["text"]:
        lines.append(f"TEKS:\n{s['text']}")
    lines += [f"CONTOH {i}: {x['ja']} | {x['id']} | {x['en']}" for i, x in enumerate(s["examples"], 1)]
    lines += [f"PERBANDINGAN {i}: {x['pattern']}: {x['difference_id']}" for i, x in enumerate(s["similar"], 1)]
    for i, q in enumerate(s["questions"], 1):
        tag = f" [SUSUN KALIMAT, tanda bintang di slot {q['arrange']['star']} dari {q['arrange']['slots']}]" if q["arrange"] else ""
        lines.append(f"SOAL {i}{tag}: {q['prompt'] or ''}\n{('Bacaan: ' + q['passage'][:3000] + chr(10)) if q['passage'] and q['passage'].strip() != s['text'] else ''}{q['stem']}")
        lines += [f"  {n}. {o['text']}" for n, o in enumerate(q["options"], 1)]
        lines.append(f"  KUNCI: {q['answer']}")
    return "\n".join(lines)


# ------------------------------------------------------------------ pemeriksaan naskah

def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\s*[—–]\s*", ", ", text or "")).strip()


def clean_scenes(scenes: list[dict]) -> list[dict]:
    out = []
    for s in scenes:
        say = {k: _clean(s["say"].get(k, "")) for k in ("id", "ja", "en")}
        points = [{k: _clean(p.get(k, "")) for k in ("id", "ja", "en")} for p in (s.get("points") or [])[:4]]
        out.append({"kind": s["kind"], "ref": s.get("ref"), "focus_option": s.get("focus_option"),
                    "order": list(s.get("order") or []), "points": [p for p in points if any(p.values())],
                    "say": say, "say_tokens": _tok(say["ja"])})
    return body(out)


def check(source: dict, scenes: list[dict]) -> list[Issue]:
    """Pemeriksaan otomatis. error = tidak bisa disetujui, warn = perlu dilihat peninjau."""
    out: list[Issue] = []

    def add(level: str, n: int | None, msg: str) -> None:
        out.append(Issue(level=level, scene=n, message=msg))

    if not scenes:
        add("error", None, "Naskah kosong")
        return out
    pools = {"example": source["examples"], "compare": source["similar"], "question": source["questions"],
             "arrange": source["questions"], "answer": source["questions"]}
    corpus = re.sub(r"\s", "", material_text(source))
    answered, asked = set(), set()
    seen: list[tuple[int, set[str]]] = []
    for n, s in enumerate(scenes, 1):
        for lang, label in (("id", "Indonesia"), ("ja", "Jepang"), ("en", "Inggris")):
            if not s["say"].get(lang):
                add("error", n, f"Ucapan bahasa {label} kosong")
        ja = s["say"].get("ja", "")
        if len(_JA_SPACED.findall(ja)) >= 3 or (len(_KANA.findall(ja)) >= 40 and not _KANJI.search(ja)):
            add("warn", n, "Ucapan Jepang ditulis serba hiragana atau memakai spasi antar kata")
        if m := _JA_LATIN.search(ja):
            add("warn", n, f"Kata asing di ucapan Jepang: {m.group()}")
        if m := _DOUBLE.search(s["say"].get("en", "")):
            add("warn", n, f"Kata ganda di ucapan Inggris: {m.group()}")
        kind, ref = s["kind"], s.get("ref")
        if kind in ("pattern", "points"):  # summary memang mengulang
            words = {w for w in re.findall(r"\w{4,}", " ".join([s["say"].get("id", ""), *(p.get("id", "") for p in s["points"])]).lower())}
            for m_no, other in seen:
                if len(words) >= 5 and len(words & other) / min(len(words), len(other)) >= 0.7:
                    add("warn", n, f"Isinya hampir sama dengan adegan {m_no}")
                    break
            if len(words) >= 5:
                seen.append((n, words))
        if kind in pools:
            if not ref or ref > len(pools[kind]):
                add("error", n, "Nomor contoh atau soal tidak ada di materi")
                continue
        if kind in ("question", "arrange", "answer"):
            q = source["questions"][ref - 1]
            asked.add(ref)
            if s.get("focus_option") and s["focus_option"] > len(q["options"]):
                add("error", n, "Nomor pilihan tidak ada di soal")
            if kind == "answer":
                answered.add(ref)
                add("warn", n, "Alasan benar dan salahnya pilihan ditulis AI. Pastikan penjelasannya tepat.")
                if s.get("focus_option") != q["answer"]:
                    add("error", n, f"Jawaban di naskah ({s.get('focus_option')}) berbeda dari kunci Question Bank ({q['answer']})")
            if kind == "arrange":
                arr = q["arrange"]
                if not arr:
                    add("error", n, "Soal ini bukan soal susun kalimat")
                elif sorted(s["order"]) != list(range(1, len(q["options"]) + 1)):
                    add("error", n, "Urutan susunan harus memuat semua pilihan satu kali")
                elif s["order"][arr["star"] - 1] != q["answer"]:
                    add("error", n, "Pilihan di tanda bintang berbeda dari kunci Question Bank")
                else:
                    add("warn", n, "Question Bank hanya menyimpan kunci di tanda bintang. Periksa urutan lengkap kalimatnya.")
        if kind == "points" and not s["points"]:
            add("error", n, "Butir papan kosong")
        for lang in ("id", "en"):
            for run in _JA_RUN.findall(s["say"].get(lang, "")):
                if run.strip("、。") not in corpus:
                    add("warn", n, f"Kalimat Jepang ini tidak ada di materi: {run}")
    for lang, label in (("id", "Indonesia"), ("ja", "Jepang"), ("en", "Inggris")):
        total = sum(speech.seconds(s["say"].get(lang, ""), lang) for s in body(scenes))
        total += sum(speech.seconds(fixed(k)["say"]["ja"], "ja") for k in ("opening", "closing"))
        if total > MAX_SECONDS * 1.05:
            add("error", None, f"Ucapan bahasa {label} sekitar {round(total / 60)} menit. Batasnya 10 menit.")
    for n, lang, text in unsaid(source, scenes)[:12]:
        add("warn", n, f"Tertulis di papan tetapi belum diucapkan ({ {'id': 'Indonesia', 'ja': 'Jepang', 'en': 'Inggris'}[lang] }): {text}")
    if source["questions"] and not asked:
        add("warn", None, "Materi ini punya soal, tetapi naskah tidak membahasnya")
    for ref in sorted(asked - answered):
        add("error", None, f"Soal {ref} dibahas tanpa adegan jawaban")
    return out


def unsaid(source: dict, scenes: list[dict]) -> list[tuple[int | None, str, str]]:
    """Tulisan papan yang tidak terdengar di ucapannya (docs/217): (adegan, bahasa, tulisan)."""
    out: list[tuple[int | None, str, str]] = []
    for lang in ("id", "ja", "en"):
        for r in board_script.unsaid(board_script.rows(source, lang), " ".join(s["say"].get(lang, "") for s in scenes)):
            out.append((None, lang, r["text"]))
        for n, s in enumerate(scenes, 1):
            points = [{"role": "use", "text": p[lang], "tr": ""} for p in s["points"] if p.get(lang)]
            out += [(n, lang, r["text"]) for r in board_script.unsaid(points, s["say"].get(lang, ""))]
    return out


def add_examples(source: dict, scenes: list[dict]) -> list[dict]:
    """Contoh di papan yang dilewati AI mendapat adegannya sendiri: kalimat dan arti dari materi, bukan karangan."""
    have = {s["ref"] for s in scenes if s["kind"] == "example"}
    new = [n for n in range(1, min(len(source["examples"]), board_script.EXAMPLES) + 1) if n not in have]
    at = max((i for i, s in enumerate(scenes) if s["kind"] in ("example", "pattern", "intro")), default=-1) + 1
    rows = [{"role": "example", "text": source["examples"][n - 1]["ja"], "id": source["examples"][n - 1]["id"], "en": source["examples"][n - 1]["en"]} for n in new]
    made = [{"kind": "example", "ref": n, "focus_option": None, "order": [], "points": [],
             "say": {k: board_script.speak({"role": "example", "text": r["text"], "tr": r.get(k, "")}, k) for k in ("id", "ja", "en")}} for n, r in zip(new, rows, strict=True)]
    return [*scenes[:at], *made, *scenes[at:]][:MAX_SCENES]


# ------------------------------------------------------------------ admin

def _get(db: Session, eid: uuid.UUID) -> LessonExplainer:
    x = db.get(LessonExplainer, eid)
    if x is None:
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    return x


def _expire(x: LessonExplainer) -> None:
    """Backend dimulai ulang saat AI menulis: jangan biarkan status menggantung."""
    if x.status == "generating" and x.created_at < datetime.now(UTC) - GENERATE_TIMEOUT:
        x.status, x.error = "failed", "Pembuatan naskah terhenti. Buat ulang."


def generate(db: Session, user: User, body: GenerateIn) -> list[LessonExplainer]:
    from app.services.ai_service import ensure_ai
    ensure_ai(db, user)
    source = {**build_source(db, user, body.key, body.material, allow_empty=True), "minutes": body.minutes, "request": body.request.strip()}
    rows = []
    for mode in body.modes:
        for old in db.scalars(select(LessonExplainer).where(
                LessonExplainer.target_key == body.key, LessonExplainer.mode == mode,
                LessonExplainer.status.in_(("generating", "failed")))):
            _expire(old)
            if old.status == "generating":
                raise _err(409, "already_running", "Naskah mode ini sedang dibuat. Tunggu sebentar.")
            old.status = "archived"
        x = LessonExplainer(target_key=body.key, title=source["title"], mode=mode, status="generating", source=source,
                            source_hash=_hash(source), scenes=[], created_by=user.id)
        db.add(x)
        rows.append(x)
    db.flush()
    audit.record(db, "explainer.generate", user.id, "lesson_explainer", body.key, meta={"modes": body.modes})
    return rows


RETRY_CODES = {"ai_too_long", "ai_invalid_output", "ai_empty"}


def _write(db: Session, user: User, x: LessonExplainer):
    """Panggil AI, ulangi satu kali bila jawabannya terpotong atau rusak. Token semua percobaan dicatat di naskah."""
    from app.services.ai_service import _call
    prompt = explainer_prompt(x.mode, material_text(x.source), int(x.source.get("minutes") or 3), x.source.get("request") or "",
                              board_script.numbered(board_script.rows(x.source, "id")))
    best = None
    for attempt in range(2):
        try:
            res, usage = _call(db, user, system=EXPLAINER_SYSTEM, content=prompt, schema=ExplainerScript,
                               prompt_version=EXPLAINER_PROMPT_VERSION, purpose="explainer")
        except HTTPException as e:
            used = getattr(e, "ai_usage", (0, 0))
            x.tokens_in, x.tokens_out = x.tokens_in + used[0], x.tokens_out + used[1]
            if best:
                break  # percobaan kedua hanya untuk melengkapi, yang pertama tetap bisa dipakai
            if attempt or getattr(e, "ai_code", None) not in RETRY_CODES:
                raise
            log.warning("explainer %s: %s, diulang sekali", x.id, e.ai_code)
            prompt += "\n\nJawaban sebelumnya terpotong atau rusak. Tulis lebih ringkas, tanpa mengulang, JSON lengkap."
            continue
        x.tokens_in, x.tokens_out = x.tokens_in + usage.input_tokens, x.tokens_out + usage.output_tokens
        lost = unsaid(x.source, clean_scenes([s.model_dump() for s in res.scenes[:MAX_SCENES]]))
        if best is None or len(lost) < best[0]:
            best = (len(lost), res, usage)
        if not lost:
            break
        prompt += board_script.again([f"({lang}) {text}" for _, lang, text in lost][:24])
    return best[1], best[2]


def _archive_older(db: Session, x: LessonExplainer) -> None:
    """Draf lama baru diarsipkan setelah versi baru berhasil, supaya kegagalan AI tidak menghilangkan draf yang ada."""
    for old in db.scalars(select(LessonExplainer).where(
            LessonExplainer.target_key == x.target_key, LessonExplainer.mode == x.mode, LessonExplainer.id != x.id,
            LessonExplainer.status.in_(("review", "rejected", "failed")))):
        old.status = "archived"


def run_generation(ids: list[uuid.UUID], user_id: uuid.UUID) -> None:
    """Latar belakang (BackgroundTasks) dengan sesi sendiri. Satu panggilan AI per mode, berisi tiga bahasa."""
    from app.db.session import SessionLocal
    from app.services import lesson_fill
    filled = None  # materi yang dilengkapi AI dipakai bersama semua mode
    for eid in ids:
        with SessionLocal() as db:
            x, user = db.get(LessonExplainer, eid), db.get(User, user_id)
            if x is None or user is None or x.status != "generating":
                continue
            try:
                if lesson_fill.needed(x.source, x.target_key):
                    filled = filled or lesson_fill.complete(db, user, x.target_key, x.source, x.source.get("request") or "")
                    x.source, x.source_hash = {**x.source, **filled[0]}, _hash(filled[1])
                    db.commit()
                res, usage = _write(db, user, x)
                x.scenes = clean_scenes(add_examples(x.source, [s.model_dump() for s in res.scenes[:MAX_SCENES]]))
                x.model = usage.model
                x.prompt_version = EXPLAINER_PROMPT_VERSION
                x.status, x.error = "review", None
                _archive_older(db, x)
                speech.prepare(framed(x.scenes))
            except HTTPException as e:
                x.status = "failed"
                x.error = ("Jawaban AI terpotong dua kali. Coba buat ulang." if getattr(e, "ai_code", None) == "ai_too_long"
                           else str(e.detail.get("message") if isinstance(e.detail, dict) else e.detail))
            except Exception as e:  # noqa: BLE001 - status harus selalu selesai
                log.exception("explainer %s gagal", eid)
                x.status, x.error = "failed", f"Naskah gagal dibuat ({type(e).__name__})"
            db.commit()


def _stale(db: Session, user: User, x: LessonExplainer) -> bool:
    if x.target_key.split(":", 1)[0] in ("lesson", "article"):
        return False  # materinya ada di kode frontend, tidak bisa dibandingkan dari sini
    try:
        return _hash(build_source(db, user, x.target_key, allow_empty=True)) != x.source_hash
    except HTTPException:
        return True


def admin_out(db: Session, user: User, x: LessonExplainer) -> AdminOut:
    _expire(x)
    ready = x.status not in ("generating", "failed")
    scenes = body(x.scenes)
    issues = check(x.source, scenes) if ready else []
    if ready:
        issues += [Issue(level="warn", message=m) for m in source_warnings(x.source)]
        if pattern_tips.missing(db, x.target_key):
            issues.append(Issue(level="warn", message=NO_KOTSU))
    return AdminOut(id=x.id, key=x.target_key, title=x.title, mode=x.mode, source=_tipped(x.source, pattern_tips.live(db, [x.target_key]).get(x.target_key)), scenes=scenes, status=x.status,
                    error=x.error, issues=issues, stale=ready and _stale(db, user, x), model=x.model,
                    tokens_in=x.tokens_in, tokens_out=x.tokens_out, review_note=x.review_note, reviewed_at=x.reviewed_at,
                    created_at=x.created_at, opening=fixed("opening"), closing=fixed("closing"))


def list_admin(db: Session, user: User, key: str | None) -> list[AdminItem]:
    stmt = select(LessonExplainer).where(LessonExplainer.status != "archived").order_by(LessonExplainer.created_at.desc())
    if key:
        stmt = stmt.where(LessonExplainer.target_key == key)
    rows = list(db.scalars(stmt.limit(200)))
    for x in rows:
        _expire(x)
    return [AdminItem(id=x.id, key=x.target_key, kind=x.source.get("kind") or "", title=x.title, mode=x.mode, status=x.status, created_at=x.created_at)
            for x in rows]


def update(db: Session, user: User, eid: uuid.UUID, scenes: list[SceneIn], publish: bool = False) -> LessonExplainer:
    """Simpan narasi. Naskah tayang tetap tayang: yang menyimpan adalah admin, yaitu penyetuju. Perubahan yang salah
    ditolak supaya versi yang sedang ditonton siswa tidak rusak atau hilang."""
    x = _get(db, eid)
    if x.status not in ("review", "rejected", "approved"):
        raise _err(409, "not_editable", "Naskah ini tidak bisa diedit")
    new = clean_scenes([s.model_dump() for s in scenes])
    live = x.status == "approved"
    if live or publish:
        if bad := next((i for i in check(x.source, new) if i.level == "error"), None):
            raise _err(409, "script_invalid", f"Belum disimpan. {f'Adegan {bad.scene}: ' if bad.scene else ''}{bad.message}")
        if not _keys_match(db, x):
            raise _err(409, "answer_changed", "Kunci di Question Bank sudah berubah. Buat ulang naskah ini.")
    x.scenes = new
    audit.record(db, "explainer.edit", user.id, "lesson_explainer", str(x.id), meta={"live": live or publish})
    if live:
        x.reviewed_by, x.reviewed_at = user.id, datetime.now(UTC)
        return x
    x.status, x.reviewed_by, x.reviewed_at = "review", None, None
    return approve(db, user, eid) if publish else x


def approve(db: Session, user: User, eid: uuid.UUID) -> LessonExplainer:
    x = _get(db, eid)
    if x.status not in ("review", "rejected"):
        raise _err(409, "not_reviewable", "Naskah ini tidak sedang menunggu persetujuan")
    if any(i.level == "error" for i in check(x.source, x.scenes)):
        raise _err(409, "script_invalid", "Perbaiki dulu bagian yang ditandai salah")
    if not _keys_match(db, x):
        raise _err(409, "answer_changed", "Kunci di Question Bank sudah berubah. Buat ulang naskah ini.")
    for old in db.scalars(select(LessonExplainer).where(LessonExplainer.target_key == x.target_key,
                                                        LessonExplainer.mode == x.mode, LessonExplainer.status == "approved")):
        old.status = "archived"
    db.flush()
    from app.services import lesson_pattern
    if (g := lesson_pattern.draft_of(db, x.target_key)) and g.meaning_id:  # polanya ikut terlihat siswa bersama naskahnya
        g.verification_status = VerificationStatus.VERIFIED
    x.status, x.reviewed_by, x.reviewed_at, x.review_note = "approved", user.id, datetime.now(UTC), None
    audit.record(db, "explainer.approve", user.id, "lesson_explainer", str(x.id), meta={"key": x.target_key, "mode": x.mode})
    return x


def reject(db: Session, user: User, eid: uuid.UUID, note: str) -> LessonExplainer:
    x = _get(db, eid)
    if x.status not in ("review", "approved"):
        raise _err(409, "not_reviewable", "Naskah ini tidak bisa ditolak")
    x.status, x.reviewed_by, x.reviewed_at, x.review_note = "rejected", user.id, datetime.now(UTC), note.strip() or None
    audit.record(db, "explainer.reject", user.id, "lesson_explainer", str(x.id), meta={"key": x.target_key, "mode": x.mode})
    return x


# ------------------------------------------------------------------ siswa

def _keys_match(db: Session, x: LessonExplainer) -> bool:
    """Kunci di naskah masih sama dengan Question Bank. Soal yang dihapus atau berubah kunci = naskah tidak ditayangkan."""
    for q in x.source.get("questions", []):
        if not q.get("id"):
            continue
        row = db.get(Question, uuid.UUID(q["id"]))
        if row is None or row.deleted_at is not None:
            return False
        opts = sorted(row.options, key=lambda o: o.position)
        if next((i for i, o in enumerate(opts, 1) if o.is_correct), None) != q["answer"]:
            return False
    return True


def playable(db: Session, eid: uuid.UUID, *, admin: bool) -> LessonExplainer:
    """Naskah yang boleh diputar pengguna ini. Yang belum tayang hanya untuk admin."""
    x = _get(db, eid)
    if not admin and (x.status != "approved" or not _keys_match(db, x)):
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    return x


def scene_text(db: Session, eid: uuid.UUID, scene: int, lang: str, *, admin: bool) -> tuple[str, str]:
    """(ucapan, bahasa) satu adegan, nomor 0 = opening. Opening dan penutup selalu Jepang. Ucapan untuk dibuatkan suara. Naskah yang belum tayang hanya untuk admin."""
    scenes = framed(playable(db, eid, admin=admin).scenes)
    s = scenes[scene] if 0 <= scene < len(scenes) else None
    text = s["say"].get(lang) if s else None
    if not text:
        raise _err(404, "not_found", "Adegan tidak ditemukan")
    return (s["say"]["ja"], "ja") if s["kind"] in FIXED else (text, lang)


def version(db: Session, keys: list[str]) -> str:
    """Penanda versi naskah dan video yang tayang. Pemutar siswa membandingkannya berkala untuk memuat perubahan."""
    rows = list(db.execute(select(LessonExplainer.id, LessonExplainer.updated_at).where(
        LessonExplainer.target_key.in_(keys), LessonExplainer.status == "approved").order_by(LessonExplainer.id)))
    rows += db.execute(select(ExplainerVideo.id, ExplainerVideo.updated_at).where(
        ExplainerVideo.target_key.in_(keys), ExplainerVideo.status == "approved").order_by(ExplainerVideo.id)).all()
    rows += db.execute(select(LessonBoard.target_key, LessonBoard.updated_at).where(LessonBoard.target_key.in_(keys)).order_by(LessonBoard.target_key)).all()
    rows += db.execute(select(PatternTip.target_key, PatternTip.updated_at).where(PatternTip.target_key.in_(keys), PatternTip.live.is_not(None)).order_by(PatternTip.target_key)).all()
    return hashlib.sha256("|".join(f"{i}:{at.isoformat()}" for i, at in rows).encode()).hexdigest()[:16]


def watchable(db: Session, kind: str) -> WatchableOut:
    """Kunci materi satu jenis yang punya video Sensei atau papan bersuara yang tayang. Isinya sendiri diambil lewat published."""
    def keys(m: type[ExplainerVideo] | type[LessonExplainer]) -> list[str]:
        return sorted(db.scalars(select(m.target_key).where(m.target_key.startswith(f"{kind}:"), m.status == "approved").distinct()))

    return WatchableOut(videos=keys(ExplainerVideo), boards=keys(LessonExplainer))


def published(db: Session, keys: list[str]) -> list[PlayerOut]:
    """Naskah yang tayang per materi. Yang terakhir disetujui atau disimpan admin paling depan: itulah mode yang
    diputar untuk siswa, karena siswa tidak memilih mode (docs/64)."""
    rows = db.scalars(select(LessonExplainer).where(LessonExplainer.target_key.in_(keys), LessonExplainer.status == "approved"))
    order = {k: i for i, k in enumerate(keys)}
    tips = pattern_tips.live(db, keys)
    return [PlayerOut(id=x.id, key=x.target_key, title=x.title, mode=x.mode, source=_tipped(x.source, tips.get(x.target_key)), scenes=framed(x.scenes))
            for x in sorted(rows, key=lambda x: (order[x.target_key], -(x.reviewed_at or x.created_at).timestamp())) if _keys_match(db, x)]
