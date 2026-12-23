"""Rawat video avatar dari server (docs/73). Tidak pernah menyetujui video, itu tetap keputusan admin.

python -m scripts.explainer_video list
python -m scripts.explainer_video redo <id>      proses ulang seluruhnya dari berkas asli (latar, ucapan, papan)
python -m scripts.explainer_video closing <id>   ganti ucapan penutup dengan salam penutup resmi, hasilnya versi baru
"""
import sys
import uuid

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models import ExplainerVideo, User
from app.services import explainer_video as svc


def main(args: list[str]) -> None:
    with SessionLocal() as db:
        if args[:1] == ["list"]:
            for x in db.scalars(select(ExplainerVideo).where(ExplainerVideo.status != "archived").order_by(ExplainerVideo.created_at)):
                print(x.id, x.status, f"{x.progress}%", x.lang, f"look={x.look}", f"keyed={x.keyed}", f"fixes={len(x.fixes)}", f"{x.duration}s", x.title, x.error or "")
                for c in x.captions[-3:]:
                    print("    ", c["start"], c["end"], c["text"])
            return
        if len(args) != 2 or args[0] not in ("redo", "closing"):
            raise SystemExit(__doc__)
        x = svc.get(db, uuid.UUID(args[1]))
        user = db.get(User, x.created_by)
        if args[0] == "redo":
            x = svc.retry(db, user, x.id)
            db.commit()
            svc.dispatch(db, x)
        else:
            x = svc.fix_closing(db, user, x.id)
            db.commit()
            svc.send_fix(x.id)
        db.refresh(x)
        print(x.id, x.status, x.error or "")


if __name__ == "__main__":
    main(sys.argv[1:])
