"""Kode gestur dan ekspresi Sensei (docs/83): aturan kode, rentang video dasar, dan alur server ke AI Worker."""
import re
from pathlib import Path
from typing import get_args

import httpx
import pytest

from app.models import ExplainerVideo
from app.schemas import explainer_video as sch
from app.services import gesture_codes as gc
from app.services import gestures as svc
from tests.conftest import register_admin
from tests.test_explainer_videos import ADMIN, INTERNAL, W, _process, _upload, worker  # noqa: F401
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import s3, s3_server  # noqa: F401

np = pytest.importorskip("numpy")
FACE = ["mouthSmileLeft", "mouthSmileRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight", "browDownLeft", "browDownRight"]


def _hand(shape: str) -> tuple:
    """Tangan tegak: pergelangan di (0, 0), pangkal jari 1 satuan di atasnya."""
    p = np.zeros((21, 3))
    reach = {"open": (1.8,) * 4, "point": (1.8, 0.7, 0.7, 0.7), "ok": (1.2, 1.8, 1.8, 1.8), "fist": (0.7,) * 4, "thumb": (0.7,) * 4}[shape]
    for r, k, x in zip((5, 9, 13, 17), reach, (-0.3, 0, 0.3, 0.6), strict=True):
        root = np.array([x, -1.0, 0])
        for j in range(4):
            p[r + j] = root * (1 + (k - 1) * j / 3)
    p[4] = {"ok": p[8] + 0.1, "thumb": [-0.3, -2.0, 0]}.get(shape, [-1.0, -0.6, 0])
    return p


def _video(parts: list[tuple]) -> dict:
    """[(detik, {sisi: (x, y, bentuk, goyang)}, {ekspresi})] menjadi titik per bingkai."""
    pose, hands, world, face = [], [], [], []
    for sec, up, look in parts:
        for i in range(round(sec * 10)):
            q = np.full((33, 2), 0.5)
            q[11], q[12] = (0.7, 0.4), (0.3, 0.4)  # lebar bahu 0,4
            h, w = np.full((2, 21, 2), np.nan), np.full((2, 21, 3), np.nan)
            q[16], q[15] = (0.4, 0.95), (0.6, 0.95)
            for k, (side, (x, y, shape, sway)) in enumerate(up.items()):
                at = np.array([0.5 + x * 0.4, 0.4 + (y + sway * np.sin(i / 2)) * 0.4])
                w[k] = _hand(shape)
                h[k] = at + (w[k][:, :2] - w[k][9, :2]) * 0.05
                q[16 if side == "board" else 15] = h[k][0]
            pose.append(q)
            hands.append(h)
            world.append(w)
            face.append([look.get(n.replace("Left", "").replace("Right", ""), 0.0) for n in FACE])
    return {"pose": np.array(pose), "hands": np.array(hands), "world": np.array(world), "face": np.array(face), "names": np.array(FACE)}


def test_every_gesture_has_its_code():
    from app.worker import gestures as g
    one = lambda x, y, shape="open": {"board": (x, y, shape, 0.1)}  # noqa: E731
    got = g.codes(_video([
        (2, {"board": (-0.62, 0.1, "open", 0.1), "out": (0.58, 0.1, "open", 0.1)}, {"mouthSmile": 0.95}),
        (3, {}, {}),
        (3, {"board": (-0.45, 0.35, "open", 0.1), "out": (0.42, 0.35, "open", 0.1)}, {}),
        (2, one(-0.05, 0.3), {"mouthSmile": 0.6}), (2, one(-0.6, 0.35), {}), (2, {"out": (0.6, 0.35, "open", 0.1)}, {}),
        (2, one(-0.4, 0.05, "point"), {"browInnerUp": 0.6}), (2, one(-0.45, 0.0, "ok"), {}), (2, one(-0.6, -0.2, "fist"), {"browDown": 0.4}),
        (2, one(-0.45, 0.0, "thumb"), {}), (2, {}, {})]))
    assert [x["code"] for x in got["gestures"]] == ["GW", "GS", "GB", "GD", "GP", "GL", "GT", "GO", "GM", "GJ", "GS"]
    assert {x["code"] for x in got["gestures"]} == set(gc.GESTURES)
    assert {x["code"] for x in got["expressions"]} == set(gc.EXPRESSIONS)
    assert got["gestures"][0]["start"] == 0 and got["gestures"][-1]["end"] == 24
    assert all(a["end"] == b["start"] for a, b in zip(got["gestures"], got["gestures"][1:], strict=False))
    assert all(x["quality"] == "good" for x in got["gestures"])


def test_frozen_hands_are_stiff_and_not_used_as_base():
    from app.worker import gestures as g
    both = lambda sway: {"board": (-0.45, 0.35, "open", sway), "out": (0.42, 0.35, "open", sway)}  # noqa: E731
    got = g.codes(_video([(5, {}, {}), (4, both(0.1), {}), (3, {}, {}), (5, both(0.0), {}), (6, {}, {})]))
    assert [(x["code"], x["quality"]) for x in got["gestures"]] == [("GS", "good"), ("GB", "good"), ("GS", "good"), ("GB", "stiff"), ("GS", "good")]
    assert [round(b["end"] - b["start"]) for b in got["bases"]] == [11, 5] and got["bases"][0]["gestures"] == ["GS", "GB"]
    with pytest.raises(ValueError):
        g.codes({**_video([(1, {}, {})]), "pose": np.full((10, 33, 2), np.nan)})


def test_codes_are_the_same_everywhere():
    assert set(get_args(sch.GestureCode)) == set(gc.GESTURES) and set(get_args(sch.ExpressionCode)) == set(gc.EXPRESSIONS)
    ts = (Path(__file__).parents[2] / "frontend/src/lib/explainer-videos.ts").read_text()
    for name, codes in (("GESTURE_CODES", gc.GESTURES), ("EXPRESSION_CODES", gc.EXPRESSIONS)):
        assert re.findall(r'"(\w+)"', re.search(rf"{name} = \[(.*?)\]", ts).group(1)) == list(codes)


RESULT = {"gestures": [{"start": 0, "end": 6, "code": "GS", "quality": "good", "still": 0}], "expressions": [{"start": 0, "end": 6, "code": "EN"}],
          "bases": [{"start": 0.3, "end": 5.7, "gestures": ["GS"], "expression": "EN"}]}


def test_worker_reads_gestures_after_the_video(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    client.get(ADMIN)
    assert not worker.gestures  # belum selesai diproses, jadi gesturnya belum dibaca
    assert _process(client, worker[0]).status_code == 200
    assert client.get(f"{ADMIN}/{vid}").json()["gestures"] is None
    client.get(ADMIN)
    client.get(ADMIN)
    assert worker.gestures == [{"job_id": vid, "run": 1}]  # tidak dikirim dua kali
    assert client.get(f"{ADMIN}/{vid}").json()["gestures"]["status"] == "wait"
    at = f"{INTERNAL}/{vid}/gestures"
    assert client.post(f"{at}/start", json={"run": 1}).status_code == 401
    assert client.post(f"{at}/start", json={"run": 2}, headers=W).status_code == 409
    info = client.post(f"{at}/start", json={"run": 1}, headers=W).json()
    assert httpx.get(info["url"]).status_code == 200 and info["stacked"] is False
    assert client.post(f"{at}/done", json={"run": 1, **RESULT, "gestures": [{**RESULT["gestures"][0], "code": "XX"}]}, headers=W).status_code == 422
    assert client.post(f"{at}/done", json={"run": 1, **RESULT}, headers=W).status_code == 200
    got = client.get(f"{ADMIN}/{vid}").json()
    assert got["gestures"] == {"status": "done", "on": "original", **RESULT} and got["status"] == "review"
    assert client.post(f"{at}/done", json={"run": 1, **RESULT}, headers=W).status_code == 409
    client.get(ADMIN)
    assert len(worker.gestures) == 1


def test_failed_reading_is_retried_a_few_times(client, db, s3, worker, monkeypatch):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}").json()["id"]
    _process(client, worker[0])
    monkeypatch.setattr(svc, "RETRY", svc.timedelta(0))
    for n in range(1, svc.MAX_TRIES + 1):
        client.get(ADMIN)
        assert worker.gestures[-1] == {"job_id": vid, "run": n}
        monkeypatch.setattr(svc, "RETRY", svc.timedelta(hours=1))
        assert client.post(f"{INTERNAL}/{vid}/gestures/failed", json={"run": n, "message": "x"}, headers=W).status_code == 200
        monkeypatch.setattr(svc, "RETRY", svc.timedelta(0))
    client.get(ADMIN)
    assert len(worker.gestures) == svc.MAX_TRIES
    # Versi olahan tanpa berkas asli dibaca dari separuh atas gambarnya
    x = db.get(ExplainerVideo, svc.uuid.UUID(vid))
    x.gestures, x.original_key = None, None
    db.commit()
    client.get(ADMIN)
    assert client.post(f"{INTERNAL}/{vid}/gestures/start", json={"run": 1}, headers=W).json()["stacked"] is True
