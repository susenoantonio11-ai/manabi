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
from app.models import GrammarPattern, LessonExplainer, User
from app.models.content import question_grammar
from app.models.enums import UserRole
from app.schemas.explainer import GenerateIn
from app.services import explainer_service as svc


def main(args: list[str]) -> None:
    with SessionLocal() as db:
        admin = db.scalar(select(User).where(User.role == UserRole.ADMIN).order_by(User.created_at).limit(1))
        if admin is None:
            sys.exit("Belum ada akun admin")
        if not args or args[0] == "list":
            n = func.count(question_grammar.c.question_id)
            for gid, pattern, level, ex, count in db.execute(
                    select(GrammarPattern.id, GrammarPattern.pattern, GrammarPattern.jlpt_level,
                           func.jsonb_array_length(GrammarPattern.examples), n)
                    .outerjoin(question_grammar, question_grammar.c.grammar_id == GrammarPattern.id)
                    .where(GrammarPattern.owner_id.is_(None)).group_by(GrammarPattern.id)
                    .order_by(n.desc(), GrammarPattern.jlpt_level.desc()).limit(15)):
                print(f"grammar:{gid} {pattern} N{level} contoh={ex} soal={count}")
            return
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
