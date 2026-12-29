"""Chat mengambang マナビ先生 untuk semua pengunjung, juga tanpa akun (docs/124).

Tamu dijawab dari `guide_templates.py` tanpa AI (docs/201), akun yang masuk dijawab AI. Percakapannya tidak disimpan di
server: browser mengirim ulang beberapa pesan terakhir. Yang tercatat hanya pemakaian AI.
"""
from sqlalchemy.orm import Session

from app.ai import guide_templates as guide
from app.ai.site_guide import LINKS, SITE_GUIDE_SYSTEM, SITE_GUIDE_VERSION, GuideReply
from app.ai.study_reader import LANG_NAME
from app.models import User
from app.schemas.site_guide import GuideIn
from app.services.ai_service import _call
from app.services.enrollment import active_packages

PURPOSE = "site_guide"


class Answer(GuideReply):
    """Jawaban ke browser. suggestions = pertanyaan siap pakai berikutnya, hanya untuk tamu.

    lang = bahasa jawabannya, bisa berbeda dari pilihan bila pertanyaannya ditulis dalam bahasa lain.
    """
    suggestions: list[str] = []
    lang: str | None = None


def _template(db: Session, body: GuideIn) -> Answer:
    """Tamu dijawab dari tanya jawab siap pakai, tanpa memanggil AI (docs/201)."""
    key, lang = guide.find(body.messages[-1].content, body.lang)
    if key is None:
        return Answer(reply=guide.UNKNOWN[lang], links=list(guide.UNKNOWN_LINKS), lang=lang,
                      suggestions=guide.suggestions(guide.UNKNOWN_NEXT, lang))
    t = guide.TOPICS[key]
    reply = t.reply[lang]
    if key == "price":
        reply = reply.replace("{price}", _guest_prices(db, lang))
    return Answer(reply=reply, links=list(t.links), lang=lang, suggestions=guide.suggestions(t.next, lang))


def _guest_prices(db: Session, lang: str) -> str:
    rows = []
    for p in active_packages(db):
        if p.price_idr:
            name = guide.PROGRAM_NAME[p.program][lang] if p.program in guide.PROGRAM_NAME else p.program
            days = f" ({guide.DAYS[lang].format(n=p.duration_days)})" if p.duration_days else ""
            rows.append(f"**{name}**, {p.name}{days}: Rp{p.price_idr:,}")
    return "\n".join([*rows, "", guide.PRICED[lang]]) if rows else guide.FREE[lang]


def _prices(db: Session) -> str:
    rows = [f"- program {p.program}, paket {p.name}: Rp{p.price_idr:,}" + (f", {p.duration_days} hari" if p.duration_days else "")
            for p in active_packages(db) if p.price_idr]
    if not rows:
        return "Semua program tanpa biaya untuk saat ini."
    return "\n".join(rows) + "\nProgram yang tidak disebut di sini tanpa biaya untuk saat ini. Pembayaran di situs belum tersedia."


def ask(db: Session, user: User | None, body: GuideIn, ip: str) -> Answer:
    if user is None:
        return _template(db, body)
    talk = []
    for m in body.messages:
        tag = "visitor" if m.role == "user" else "sensei"
        # Tanda < diganti supaya pesan tidak bisa menutup tag dan menyamar sebagai fakta
        talk.append(f"<{tag}>{m.content.replace('<', '＜')}</{tag}>")
    content = "\n".join([
        f"<prices>\n{_prices(db)}\n</prices>",
        "<visitor_status>sudah masuk ke akunnya</visitor_status>",
        *talk,
        f"<answer_language>{LANG_NAME[body.lang]}</answer_language>\nBalas pesan terakhir pengunjung.",
    ])
    res, _ = _call(db, user, system=SITE_GUIDE_SYSTEM, content=content, schema=GuideReply, prompt_version=SITE_GUIDE_VERSION,
                   purpose=PURPOSE, ip=ip)
    return Answer(reply=res.reply, links=[k for k in dict.fromkeys(res.links) if k in LINKS][:3])
