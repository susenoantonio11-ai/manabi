"""Unduh model MediaPipe (Apache-2.0) saat image worker dibangun, dikunci dengan sha256 (docs/83).

    python gesture_models.py <folder>"""
import hashlib
import sys
import urllib.request
from pathlib import Path

BASE = "https://storage.googleapis.com/mediapipe-models/"
MODELS = {
    "pose.task": ("pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task", "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"),
    "hand.task": ("hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task", "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"),
    "face.task": ("face_landmarker/face_landmarker/float16/1/face_landmarker.task", "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"),
}


def main(folder: str) -> None:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    for name, (path, digest) in MODELS.items():
        with urllib.request.urlopen(BASE + path, timeout=120) as r:
            data = r.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise SystemExit(f"Isi model {name} tidak sesuai")
        (out / name).write_bytes(data)


if __name__ == "__main__":
    main(sys.argv[1])
