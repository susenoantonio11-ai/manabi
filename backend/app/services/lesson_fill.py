"""Materi yang baru berupa judul dilengkapi AI sebelum naskahnya ditulis (docs/84), supaya semua topik bisa dibuatkan naskah.

Isinya disimpan sebagai draf di pola atau materi yang dipilih, jadi bisa diperiksa dan diubah lewat Ubah materi, dan siswa
belum melihatnya sebelum naskah atau videonya disetujui. Materi bawaan (kanji, kosakata, pola yang sudah tayang) tidak
diubah: contohnya hanya dipakai di naskah ini. Soal tanpa kunci tidak pernah diisi AI."""
import copy
import uuid

from sqlalchemy.orm import Session

from app.ai.lesson_topic import LESSON_TOPIC_VERSION, SYSTEM, LessonTopicDraft, topic_prompt
from app.models import GrammarPattern, User
from app.schemas.explainer import PatternSuggestIn, TopicSuggestIn
from app.services import lesson_material, lesson_pattern
from app.services.explainer_service import MAX_EXAMPLES, _err, _tok, build_source


def needed(s: dict, key: str) -> bool:
    """Materi belum cukup untuk dijelaskan. Bacaan dan soal selalu punya isinya sendiri."""
    kind = key.partition(":")[0]
    if kind in ("question", "choukai", "passage"):
        return False
    if kind == "grammar":
        return not (s["meaning"]["id"] or s["meaning"]["en"]) or not s["examples"]
    return not (s["text"] or s["examples"] or s["questions"])


def _add(s: dict, meaning: dict, examples: list[dict]) -> None:
    s["meaning"] = {k: s["meaning"][k] or meaning.get(k, "") for k in ("id", "en")}
    if not s["examples"]:
        s["examples"] = [{"ja": x["ja"], "tokens": _tok(x["ja"]), "id": x.get("id") or "", "en": x.get("en") or ""} for x in examples if x.get("ja")][:MAX_EXAMPLES]


def complete(db: Session, user: User, key: str, source: dict, request: str = "") -> tuple[dict, dict]:
    """(materi untuk naskah, materi yang tersimpan). Keduanya sama kecuali contohnya hanya untuk naskah ini."""
    if not needed(source, key):
        return source, source
    kind, _, ref = key.partition(":")
    request = request.strip()[:1000]
    if kind == "grammar":
        g = db.get(GrammarPattern, uuid.UUID(ref))
        d = lesson_pattern.suggest(db, user, PatternSuggestIn(pattern=g.pattern, jlpt_level=g.jlpt_level, request=request)).draft
        if lesson_pattern.draft_of(db, key):
            lesson_pattern.take(g, d)
        else:
            s = copy.deepcopy(source)
            _add(s, {"id": d.meaning_id or "", "en": d.meaning_en or ""}, [e.model_dump() for e in d.examples])
            s["formation"] = s["formation"] or d.formation or None
            return _marked(s), source
    elif kind == "topic":
        t = lesson_material.get(db, uuid.UUID(ref))
        lesson_material.take(t, lesson_material.suggest(db, user, TopicSuggestIn(
            kind=t.kind, program=t.program, jlpt_level=t.jlpt_level, category=t.category, title=t.title, request=request)))
    else:
        from app.services.ai_service import _call
        known = "\n".join(f"{f['label']}: {f['text']}" for f in source["facts"])
        meaning = source["meaning"]["id"] or source["meaning"]["en"]
        prompt = topic_prompt(kind="word", title=source["title"], level=source["level"] or "", chars=0, category="",
                              request="\n".join(x for x in (f"Arti: {meaning}" if meaning else "", known, request) if x))
        res, _ = _call(db, user, system=SYSTEM, content=prompt, schema=LessonTopicDraft, prompt_version=LESSON_TOPIC_VERSION, purpose="lesson_topic")
        s = copy.deepcopy(source)
        _add(s, {"id": res.meaning_id.strip(), "en": res.meaning_en.strip()}, [i.model_dump() for i in res.items])
        if not s["examples"]:
            raise _err(502, "ai_empty", "AI tidak mengembalikan isi untuk materi ini. Coba lagi.")
        return _marked(s), source
    db.flush()
    s = {**source, **build_source(db, user, key, allow_empty=True)}
    if needed(s, key) and not (s["meaning"]["id"] or s["meaning"]["en"]):
        raise _err(502, "ai_empty", "AI tidak mengembalikan isi untuk materi ini. Coba lagi.")
    return _marked(s), s


def _marked(s: dict) -> dict:
    s["ai_written"] = True
    return s
