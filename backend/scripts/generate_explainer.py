"""Buat naskah video pembahasan (docs/60) dari server, tanpa membuka halaman Add Material. Hasilnya berstatus review:
tetap harus disetujui guru/official/admin di Add Material sebelum terlihat siswa.

Jalankan di container backend:
    python -m scripts.generate_explainer list                     # pola grammar dengan soal berkunci terbanyak
    python -m scripts.generate_explainer grammar:<id> quick steps deep
Mencetak token AI per naskah dan hasil pemeriksaan otomatis. Tidak mencetak key atau rahasia."""
import json
import sys

from sqlalchemy import func, select

from app.db.session import SessionLocal
from app.models import GrammarPattern, LessonExplainer, Question, QuestionOption, User
from app.models.content import question_grammar
from app.models.enums import UserRole
from app.schemas.explainer import GenerateIn
from app.services import explainer_service as svc
from app.services.question_service import visible_clause


def _keyed(db, admin: User, gid) -> int:
    """Soal yang benar-benar bisa dibahas: terlihat oleh admin ini dan punya kunci."""
    return db.scalar(select(func.count(func.distinct(Question.id)))
                     .join(question_grammar, question_grammar.c.question_id == Question.id)
                     .join(QuestionOption, QuestionOption.question_id == Question.id)
                     .where(question_grammar.c.grammar_id == gid, QuestionOption.is_correct.is_(True), visible_clause(admin.id))) or 0


def main(args: list[str]) -> None:
    with SessionLocal() as db:
        admins = list(db.scalars(select(User).where(User.role == UserRole.ADMIN).order_by(User.created_at)))
        if not admins:
            sys.exit("Belum ada akun admin")
        if not args or args[0] == "list":
            n = func.count(question_grammar.c.question_id)
            rows = db.execute(
                select(GrammarPattern.id, GrammarPattern.pattern, GrammarPattern.jlpt_level,
                       func.jsonb_array_length(GrammarPattern.examples), n)
                .outerjoin(question_grammar, question_grammar.c.grammar_id == GrammarPattern.id)
                .where(GrammarPattern.owner_id.is_(None)).group_by(GrammarPattern.id)
                .order_by(n.desc(), GrammarPattern.jlpt_level.desc()).limit(25))
            for gid, pattern, level, ex, count in rows:
                keyed = [_keyed(db, a, gid) for a in admins]
                print(f"grammar:{gid} {pattern} N{level} contoh={ex} soal_terkait={count} siap_dibahas_per_admin={keyed}")
            return
        kind, _, ref = args[0].partition(":")
        # Pakai admin yang bisa melihat soal terbanyak untuk pola ini
        admin = max(admins, key=lambda a: _keyed(db, a, ref)) if kind == "grammar" else admins[0]
        body = GenerateIn(key=args[0], modes=args[1:] or ["quick"])
        ids = [x.id for x in svc.generate(db, admin, body)]
        db.commit()
        admin_id = admin.id
    svc.run_generation(ids, admin_id)
    with SessionLocal() as db:
        admin = db.get(User, admin_id)
        for eid in ids:
            x = svc.admin_out(db, admin, db.get(LessonExplainer, eid))
            print(f"== {x.mode} status={x.status} model={x.model} token_masuk={x.tokens_in} token_keluar={x.tokens_out} {x.error or ''}")
            for i in x.issues:
                print(f"   [{i.level}] adegan {i.scene}: {i.message}")
            for n, s in enumerate(x.scenes, 1):
                print(f"   {n}. {s['kind']} ref={s['ref']} fokus={s['focus_option']} urut={s['order']} "
                      + json.dumps({"say": s["say"], "points": s["points"]}, ensure_ascii=False))


if __name__ == "__main__":
    main(sys.argv[1:])
