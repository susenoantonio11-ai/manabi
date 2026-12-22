"""Development: proses video papan Pembahasan di komputer ini, tanpa AI Worker (docs/65). Butuh ffmpeg, opencv, dan
faster-whisper dari requirements-worker.txt. Di produksi pekerjaan ini dilakukan AI Worker.

    python -m scripts.process_explainer_video <id video> [ucapan.json]

ucapan.json = [{start, end, text}] dipakai menggantikan faster-whisper bila tidak terpasang.
"""
import json
import sys
import tempfile
import uuid
from pathlib import Path

from app.db.session import SessionLocal
from app.schemas.explainer_video import DoneIn
from app.services import explainer_video as svc
from app.services.storage import get_storage
from app.worker import sensei_video as sv


def main(vid: str, heard: str | None = None) -> None:
    with SessionLocal() as db, tempfile.TemporaryDirectory() as tmp:
        x = svc.get(db, uuid.UUID(vid))
        x.run += 1
        st = get_storage(x.storage_backend)
        src = st.download_to(x.original_key, Path(tmp) / "source.bin")
        if heard:
            segments = json.loads(Path(heard).read_text())
        else:
            from app.worker.asr import FasterWhisperEngine
            segments = sv.listen(src, Path(tmp), FasterWhisperEngine("small"), x.lang, prompt=svc.spelling(x))
        out = Path(tmp) / "figure.mp4"
        info = sv.convert(src, out)
        st.put_at(svc.result_key(x), out.read_bytes(), "video/mp4")
        svc.finish(db, x, DoneIn(run=x.run, segments=segments, **info))
        db.commit()
        print(f"{x.status}: {info}, {len(x.scenes)} papan, {len(x.captions)} teks")


if __name__ == "__main__":
    main(*sys.argv[1:3])
