"""Membaca gestur dan ekspresi Sensei dari video avatar (docs/83).

Titik badan, tangan, dan wajah dibaca MediaPipe (Apache-2.0) 10 kali per detik, lalu diubah menjadi kode tetap dari
services/gesture_codes.py dengan aturan yang bisa dijelaskan. Tidak memakai AI berbayar dan tidak menyentuh database.

Satuan jarak = lebar bahu, diukur dari tengah bahu, supaya angkanya sama untuk rekaman tegak, melebar, dekat, atau jauh.
x negatif = kiri gambar, yaitu tangan kanan Sensei dan sisi papan di Smart Classroom."""
import logging
import os
from pathlib import Path

import numpy as np

log = logging.getLogger("manabi.worker.gestures")
FPS = 10
WIDTH = 540
MODELS = Path(os.environ.get("GESTURE_MODELS", "/opt/gesture-models"))
# Setiap aturan di bawah berubah, naikkan VERSION di services/gesture_codes.py: video lama dibaca ulang

MIN_GESTURE = 0.6      # detik, yang lebih pendek hanya peralihan
MIN_FACE = 0.8
STILL = 0.06           # tangan yang bergeser kurang dari ini terlihat membeku
STIFFENING = 1.8       # detik, tangan terangkat yang membeku selama ini mulai terlihat kaku
FROZEN = 3.0           # selama ini pasti kaku
SAME_POSE = 9.0        # pose terangkat yang sama selama ini terasa monoton walau bergerak sedikit
JUMP = 0.45            # lebar bahu dalam satu bingkai (0,1 detik): tangan meloncat, bukan bergerak
EDGE = 0.3             # peralihan di kedua ujung tidak ikut menjadi video dasar
NEUTRAL = ("GS", "GB", "GP", "GL")
MIN_BASE = 4.0         # video dasar yang lebih pendek terlalu sering diulang


# ------------------------------------------------------------------ membaca titik dari gambar

def landmarks(src: Path, keyed: bool = False, on_progress=None) -> dict[str, np.ndarray]:
    """keyed = hasil olahan MANABI, gambarnya di separuh atas dan topengnya di separuh bawah."""
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    from app.worker.sensei_video import _even, _frames, probe

    info = probe(src)
    w = min(WIDTH, _even(info["width"]))
    h = _even(info["height"] * w / info["width"])
    if keyed:
        h = _even(h / 2) * 2
    tall = h // 2 if keyed else h
    base = lambda name: BaseOptions(model_asset_path=str(MODELS / name))  # noqa: E731
    mode = vision.RunningMode.VIDEO
    pose_out, hand_out, world_out, face_out, names = [], [], [], [], None
    with vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=base("pose.task"), running_mode=mode)) as pose, \
            vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=base("hand.task"), running_mode=mode, num_hands=2,
                                                                                   min_hand_detection_confidence=0.3)) as hand, \
            vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=base("face.task"), running_mode=mode,
                                                                                   output_face_blendshapes=True)) as face:
        for i, f in enumerate(_frames(src, w, h, FPS)):
            img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(f[:tall, :, ::-1]))
            at = i * 1000 // FPS
            p, hs, fc = pose.detect_for_video(img, at), hand.detect_for_video(img, at), face.detect_for_video(img, at)
            pose_out.append([[q.x * w / tall, q.y] for q in p.pose_landmarks[0]] if p.pose_landmarks else np.full((33, 2), np.nan))
            a, b = np.full((2, 21, 2), np.nan), np.full((2, 21, 3), np.nan)
            for k, (flat, deep) in enumerate(zip(hs.hand_landmarks[:2], hs.hand_world_landmarks[:2], strict=True)):
                a[k] = [[q.x * w / tall, q.y] for q in flat]
                b[k] = [[q.x, q.y, q.z] for q in deep]
            hand_out.append(a)
            world_out.append(b)
            if fc.face_blendshapes:
                names = names or [c.category_name for c in fc.face_blendshapes[0]]
                face_out.append([c.score for c in fc.face_blendshapes[0]])
            else:
                face_out.append([np.nan] * 52)
            if on_progress and i % 50 == 0:
                on_progress(min(1.0, i / FPS / max(1.0, info["duration"])))
    return {"pose": np.array(pose_out, float), "hands": np.array(hand_out), "world": np.array(world_out),
            "face": np.array(face_out, float), "names": np.array(names or [])}


# ------------------------------------------------------------------ titik menjadi kode

def _shape(w: np.ndarray, flat: np.ndarray) -> str:
    """Bentuk satu tangan. Jarak ujung jari ke pergelangan dibagi jarak pangkal jari: di atas 1,45 jari lurus, di bawah 0,95
    jari mengepal, di antaranya jari santai (telapak terbuka dari samping)."""
    reach = [np.linalg.norm(w[r + 3] - w[0]) / (np.linalg.norm(w[r] - w[0]) + 1e-9) for r in (5, 9, 13, 17)]
    index, rest = reach[0], reach[1:]
    palm = np.linalg.norm(w[9] - w[0]) + 1e-9
    if min(rest) > 1.45 and index < 1.45 and np.linalg.norm(w[4] - w[8]) < 0.5 * palm:
        return "ok"
    if index > 1.45 and max(rest) < 1.0:
        return "point"
    if max(reach) < 0.95:
        lift = (min(flat[5][1], flat[6][1]) - flat[4][1]) / (np.hypot(*(flat[9] - flat[0])) + 1e-9)
        return "thumb" if lift > 0.5 else "fist"
    return "open"


def _mode(labels: list[str], half: int) -> list[str]:
    out = []
    for i in range(len(labels)):
        near = labels[max(0, i - half):i + half + 1]
        out.append(max(dict.fromkeys([labels[i], *near]), key=near.count))
    return out


def _runs(labels: list[str]) -> list[list]:
    out: list[list] = []
    for i, x in enumerate(labels):
        if out and out[-1][2] == x:
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1, x])
    return out


def _merge(runs: list[list], least: int) -> list[list]:
    """Potongan yang terlalu pendek adalah peralihan: digabung ke tetangga yang lebih panjang."""
    runs = [list(r) for r in runs]
    while len(runs) > 1:
        k = min(range(len(runs)), key=lambda i: runs[i][1] - runs[i][0])
        if runs[k][1] - runs[k][0] >= least:
            break
        side = max((j for j in (k - 1, k + 1) if 0 <= j < len(runs)), key=lambda j: runs[j][1] - runs[j][0])
        runs[side][0], runs[side][1] = min(runs[side][0], runs[k][0]), max(runs[side][1], runs[k][1])
        runs.pop(k)
        joined: list[list] = []
        for r in runs:
            if joined and joined[-1][2] == r[2]:
                joined[-1][1] = r[1]
            else:
                joined.append(r)
        runs = joined
    return runs


def _hands(d: dict[str, np.ndarray]) -> tuple[np.ndarray, list[list[str | None]]]:
    """Letak kedua tangan [bingkai, sisi, xy] dalam lebar bahu dan bentuknya. Sisi 0 = kiri gambar (sisi papan)."""
    pose, hands = d["pose"], d["hands"]
    n = len(pose)
    unit = float(np.nanmedian(np.hypot(*(pose[:, 11] - pose[:, 12]).T))) or 1.0
    mid = (pose[:, 11] + pose[:, 12]) / 2
    at = np.full((n, 2, 2), np.nan)
    shape: list[list[str | None]] = [[None, None] for _ in range(n)]
    for i in range(n):
        for k in range(2):
            h = hands[i, k]
            if not np.isfinite(h[0, 0]) or not np.isfinite(mid[i, 0]):
                continue
            far = [np.hypot(*(h[0] - pose[i, j])) for j in (16, 15)]
            side = int(np.argmin(far))
            if np.isfinite(at[i, side, 0]):  # dua tangan di sisi yang sama: yang lebih kiri di sisi papan
                x = (h[9, 0] - mid[i, 0]) / unit
                side = 1 - side
                if (x < at[i, 1 - side, 0]) != (side == 0):
                    at[i, side], shape[i][side] = at[i, 1 - side], shape[i][1 - side]
                    side = 1 - side
            at[i, side] = (h[9] - mid[i]) / unit
            shape[i][side] = _shape(d["world"][i, k], h)
    for side in range(2):  # tangan yang luput sebentar diisi dari bingkai di sekitarnya
        ok = np.flatnonzero(np.isfinite(at[:, side, 0]))
        for a, b in zip(ok, ok[1:], strict=False):
            if 1 < b - a <= 4:
                for i in range(a + 1, b):
                    at[i, side] = at[a, side] + (at[b, side] - at[a, side]) * (i - a) / (b - a)
                    shape[i][side] = shape[a][side]
    return at, shape


def _gesture(at: np.ndarray, shape: list[str | None]) -> str:
    up = [bool(np.isfinite(p[0]) and (p[1] < 0.58 or (abs(p[0]) > 0.22 and p[1] < 0.66) or (abs(p[0]) > 0.42 and p[1] < 0.72))) for p in at]
    if all(up):
        return "GW" if at[1][0] - at[0][0] > 1.05 else "GB"
    if not any(up):
        return "GS"
    side = 0 if up[0] else 1
    x, y = at[side]
    if special := {"point": "GT", "ok": "GO", "fist": "GM", "thumb": "GJ"}.get(shape[side] or ""):
        return special
    if y < 0.5 and (x > -0.2 if side == 0 else x < 0.2):
        return "GD"
    return "GP" if side == 0 else "GL"


def _faces(d: dict[str, np.ndarray]) -> list[str]:
    names = list(d["names"])
    n = len(d["face"])
    if not names:
        return ["EN"] * n
    def mean(*keys: str) -> np.ndarray:
        v = np.mean([np.nan_to_num(d["face"][:, names.index(k)]) for k in keys], axis=0)
        k = np.ones(FPS) / FPS  # rata-rata satu detik, supaya gerak bibir saat bicara dan kedipan tidak dihitung ekspresi
        return np.convolve(np.pad(v, (FPS // 2, FPS - 1 - FPS // 2), mode="edge"), k, mode="valid")
    smile = mean("mouthSmileLeft", "mouthSmileRight")
    brow = np.maximum(mean("browInnerUp"), mean("browOuterUpLeft", "browOuterUpRight"))
    down = mean("browDownLeft", "browDownRight")
    return ["EG" if s >= 0.8 else "EF" if d_ >= 0.22 and s < 0.3 else "EA" if b >= 0.25 else "ES" if s >= 0.4 else "EN"
            for s, b, d_ in zip(smile, brow, down, strict=True)]


def _quality(at: np.ndarray, code: str) -> tuple[str, float]:
    """(mutu, detik terlama tangan membeku). Tangan di bawah memang boleh diam."""
    if code == "GS":
        return "good", 0.0
    core = at[2:-2] if len(at) > 8 else at
    seen = [s for s in range(2) if np.isfinite(core[:, s, 0]).mean() > 0.5]
    if not seen:
        return "fair", 0.0
    path = [core[np.isfinite(core[:, s, 0]), s] for s in seen]
    jump = any(np.hypot(*np.diff(p, axis=0).T).max(initial=0) > JUMP for p in path)
    longest = 0
    for i in range(len(core)):
        j = i + longest + 1
        while j <= len(core) and all(_span(core[i:j, s]) <= STILL for s in seen):
            longest = j - i
            j += 1
    still = longest / FPS
    if jump or still >= FROZEN:
        return "stiff", still
    return ("fair" if still >= STIFFENING or len(at) / FPS > SAME_POSE else "good"), still


def _span(p: np.ndarray) -> float:
    p = p[np.isfinite(p[:, 0])]
    return float(np.ptp(p, axis=0).max()) if len(p) else 0.0


def bases(gestures: list[dict], faces: list[dict]) -> list[dict]:
    """Rentang menyambung yang cocok untuk video dasar, terpanjang lebih dulu. Hanya gestur netral yang bagus: jempol atau
    telunjuk yang diulang di kalimat lain tidak masuk akal."""
    out: list[dict] = []
    for g in gestures:
        if g["quality"] != "good" or g["code"] not in NEUTRAL:
            continue
        if out and out[-1]["end"] == g["start"]:
            out[-1]["end"] = g["end"]
            out[-1]["gestures"] += [] if g["code"] in out[-1]["gestures"] else [g["code"]]
        else:
            out.append({"start": g["start"], "end": g["end"], "gestures": [g["code"]]})
    out = [{**b, "start": round(b["start"] + EDGE, 1), "end": round(b["end"] - EDGE, 1)} for b in out if b["end"] - b["start"] >= MIN_BASE + 2 * EDGE]
    for b in out:
        long: dict[str, float] = {}
        for f in faces:
            long[f["code"]] = long.get(f["code"], 0) + max(0, min(b["end"], f["end"]) - max(b["start"], f["start"]))
        b["expression"] = max(long, key=long.get) if long else "EN"
    return sorted(out, key=lambda b: b["start"] - b["end"])


def codes(d: dict[str, np.ndarray]) -> dict:
    """Titik per bingkai menjadi daftar gestur, daftar ekspresi, dan rentang terbaik untuk video dasar."""
    n = len(d["pose"])
    if not n or not np.isfinite(d["pose"][:, 11, 0]).any():
        raise ValueError("Badan Sensei tidak terlihat di video")
    at, shape = _hands(d)
    raw = _mode([_gesture(at[i], shape[i]) for i in range(n)], 3)
    sec = lambda i: round(i / FPS, 1)  # noqa: E731
    gestures = []
    for a, b, code in _merge(_runs(raw), round(MIN_GESTURE * FPS)):
        quality, frozen = _quality(at[a:b], code)
        gestures.append({"start": sec(a), "end": sec(b), "code": code, "quality": quality, "still": round(frozen, 1)})
    faces = [{"start": sec(a), "end": sec(b), "code": code} for a, b, code in _merge(_runs(_mode(_faces(d), 3)), round(MIN_FACE * FPS))]
    return {"gestures": gestures, "expressions": faces, "bases": bases(gestures, faces)}


def read(src: Path, keyed: bool = False, on_progress=None) -> dict:
    return codes(landmarks(src, keyed, on_progress))
