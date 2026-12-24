"""Sulih suara video pembahasan Sensei (docs/103)."""
import io

import numpy as np
import pytest
import sqlalchemy as sa
import soundfile as sf

from app.models import ExplainerSubtitle
from app.services import dubbing, speech, tts
from tests.conftest import register
from tests.test_explainers import mock_ai  # noqa: F401
from tests.test_subtitles import SAID, VIDEO, _video

RATE = speech.RATE


def _tone(seconds: float) -> np.ndarray:
    return (0.3 * np.sin(np.arange(int(seconds * RATE)) * 0.06)).astype("float32")


@pytest.fixture
def voices(monkeypatch):
    """Mesin suara tiruan: tiap ucapan 0,5 detik. Antrean dijalankan langsung supaya hasilnya bisa diperiksa."""
    said = []
    monkeypatch.setattr(speech, "pieces", lambda text, lang, voice="male", speed=1.0: said.append((text, lang, speed)) or [_tone(0.5 / speed), _tone(0.1)])
    monkeypatch.setattr(dubbing, "available", lambda: list(dubbing.LANGS))
    monkeypatch.setattr(dubbing, "_sound", lambda x: _tone(3))
    monkeypatch.setattr(dubbing, "_queue", lambda *job: dubbing._make(*job))
    return said


def _dub(client, x, lang="vi", **kw):
    return client.post(f"{VIDEO}/{x.id}/dub", json={"lang": lang, **kw})


def test_voice_is_made_once_and_japanese_stays_sensei(client, db, mock_ai, voices):  # noqa: F811
    x = _video(db)
    x.duration = 3.0
    db.commit()
    register(client)
    assert _dub(client, x).json()["state"] == "making"
    r = _dub(client, x).json()
    assert r["state"] == "ready" and r["credits"] == [speech.MULTI_CREDIT, tts.credit("male")]  # baris pertama memuat pola Jepang
    assert len(voices) == 2 and not any(SAID[1] in t for t, _, _ in voices)  # 写真を撮っても… dari videonya
    mp3 = client.get(r["url"])
    assert mp3.headers["content-type"] == "audio/mpeg" and abs(sf.info(io.BytesIO(mp3.content)).duration - 3) < 0.5  # sepanjang videonya
    register(client, email="b@example.com")
    assert _dub(client, x).json()["url"] == r["url"] and len(voices) == 2


def test_changed_translation_makes_new_voice(client, db, mock_ai, voices):  # noqa: F811
    x = _video(db)
    register(client)
    _dub(client, x)
    old = _dub(client, x).json()["url"]
    row = db.scalar(sa.select(ExplainerSubtitle))
    row.lines = {**row.lines, SAID[2]: "Nghĩa là có được không."}
    db.commit()
    assert _dub(client, x).json()["state"] == "making"
    assert _dub(client, x).json()["url"] != old and voices[-1][0] == "Nghĩa là có được không."


def test_failure_is_told_and_retried_only_on_request(client, db, mock_ai, voices, monkeypatch):  # noqa: F811
    x = _video(db)
    register(client)
    jobs = []
    monkeypatch.setattr(dubbing, "_queue", lambda *job: jobs.append(job))
    _dub(client, x)
    dubbing._note(*jobs[0], state="failed", error="Mesin suara sedang sibuk")
    r = _dub(client, x).json()
    assert (r["state"], r["message"]) == ("failed", "Mesin suara sedang sibuk") and len(jobs) == 1
    assert _dub(client, x, retry=True).json()["state"] == "making" and len(jobs) == 2
    # Server diganti di tengah pembuatan: dikerjakan ulang sendiri
    assert _dub(client, x).json()["state"] == "making" and len(jobs) == 2
    monkeypatch.setattr(dubbing, "STALE", -1)
    assert _dub(client, x).json()["state"] == "making" and len(jobs) == 3


def test_access_languages_and_engine_off(client, db, mock_ai, monkeypatch):  # noqa: F811
    x = _video(db, status="review")
    register(client)
    assert _dub(client, x).status_code == 404
    x.status = "approved"
    db.commit()
    assert _dub(client, x, "th").status_code == 422 and _dub(client, x, "id").status_code == 422
    r = _dub(client, x)
    assert r.status_code == 503 and r.json()["error"]["code"] == "tts_unavailable"


def test_cut_sentences_are_read_as_one(db):
    x = _video(db, lines=["Caranya, ubah ke bentuk", "nai lalu tambah.", "ブッド", "食べないでください。", "Selesai."])
    done = {"Caranya, ubah ke bentuk": "Cách làm là đổi", "nai lalu tambah.": "sang thể ない.", "ブッド": "dạng", "Selesai.": ""}
    got = [(i["start"], i["text"], i["lang"]) for i in dubbing.lines(x, done, "vi")]
    assert got == [(0.0, "Cách làm là đổi sang thể ない.", "vi"), (2.0, "dạng", "vi"), (3.0, None, "ja"), (4.0, "Selesai.", "id")]


def test_tempo_rises_only_when_needed():
    items = [{"start": float(i * 2), "text": "a"} for i in range(5)]
    assert dubbing.tempo(items, [1.5] * 5, 10) == 1.0
    fast = dubbing.tempo(items, [2.6] * 5, 10.5)
    assert 1.0 < fast <= dubbing.FASTEST
    assert dubbing.tempo(items, [9.0] * 5, 10) == dubbing.FASTEST
    assert dubbing.place([0, 2, 4], [3, 0.5, 1]) == [0, 3 + dubbing.GAP, 4]


def test_sensei_clip_is_cut_at_the_pause():
    a = _tone(4)
    a[int(1.8 * RATE):int(1.95 * RATE)] = 0  # jeda sebenarnya sedikit sebelum batas yang dicatat mesin
    assert 1.8 <= dubbing._quiet(a, 2.0) / RATE <= 1.95
