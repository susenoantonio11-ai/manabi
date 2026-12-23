"""Antrean AI Worker (docs/77): materi punya jalur sendiri, video baru didahulukan, dan video yang terputus dilanjutkan."""
from pathlib import Path

import pytest

from tests.test_transcription_remote import FakeRedis


@pytest.fixture
def tasks(monkeypatch):
    pytest.importorskip("celery")
    from app.worker.remote import tasks as t
    monkeypatch.setattr(t, "_redis", FakeRedis())
    sent = []
    for task in (t.explainer_video, t.ocr_document, t.pull_pending, t.read_gestures):
        monkeypatch.setattr(task, "apply_async", lambda args=None, _n=task.name, **kw: sent.append((_n.split(".")[1], args and args[0], kw)))
    t.sent = sent
    return t


def test_material_has_its_own_lane(tasks):
    tasks.enqueue_document("a", 1, "board")
    assert tasks.sent[-1][2] == {"priority": 0, "queue": "transcription"}  # worker ringan belum hidup
    tasks.rds().set(tasks.QUICK_ALIVE, "1")
    tasks.enqueue_document("b", 1, "board")
    tasks.enqueue_document("c", 1)
    assert [s[2] for s in tasks.sent[-2:]] == [{"priority": 0, "queue": "quick"}, {"priority": 3, "queue": "quick"}]


def test_new_uploads_go_first(tasks):
    tasks.enqueue_video("old", 1, True)
    tasks.enqueue_video("new", 1)
    assert [s[2]["priority"] for s in tasks.sent] == [9, 0]


def test_interrupted_video_is_picked_up_again(tasks, monkeypatch):
    monkeypatch.setattr(tasks, "sweep_tmp", lambda cfg: None)
    tasks.rds().hset(tasks.VIDEOS_KEY, "v", 3)
    tasks._on_ready()
    assert ("explainer_video", {"job_id": "v", "run": 3}, {}) in tasks.sent


def test_background_and_speech_run_together(tasks, monkeypatch, tmp_path):
    """Dua tahap berjalan bersamaan, dan penghentian worker mengembalikan video ke antrean, bukan menyimpan hasil separuh."""
    import threading

    from app.worker import sensei_video as sv
    both, done = threading.Barrier(2, timeout=5), []

    class Api:
        def video_start(self, *a):
            return {"url": "u", "max_seconds": 600, "lang": "ja", "upload": {}}

        def download_url(self, url, dst):
            Path(dst).write_bytes(b"x")
            return dst

        def video_progress(self, *a): ...
        def upload_form(self, *a): ...

        def video_done(self, vid, run, result, segments):
            done.append(segments)

    monkeypatch.setattr(tasks, "_client", Api())
    monkeypatch.setattr(tasks, "models", lambda: type("M", (), {"engine": lambda self, size: None})())
    monkeypatch.setattr(tasks.cfg, "tmp_dir", str(tmp_path))
    monkeypatch.setattr(sv, "probe", lambda src: {"duration": 10})
    monkeypatch.setattr(sv, "listen", lambda *a: both.wait() is not None and [{"start": 0, "end": 1, "text": "はい"}])
    monkeypatch.setattr(sv, "convert", lambda src, out, p: both.wait() is not None and {"duration": 10})
    tasks.explainer_video({"job_id": "v", "run": 1})
    assert done == [[{"start": 0, "end": 1, "text": "はい"}]] and tasks.rds().hgetall(tasks.VIDEOS_KEY) == {}

    def stop(src, out, p):
        both.wait()
        monkeypatch.setattr(tasks, "_stopping", True)
        return {"duration": 10}
    monkeypatch.setattr(sv, "convert", stop)
    tasks.explainer_video({"job_id": "v", "run": 2, "low": True})
    assert len(done) == 1 and tasks.sent[-1][2] == {"countdown": 5, "priority": 9}


def test_gestures_wait_behind_everything(tasks):
    tasks.enqueue_gestures("v", 1)
    assert tasks.sent == [("gestures", {"job_id": "v", "run": 1}, {"priority": 9})]
