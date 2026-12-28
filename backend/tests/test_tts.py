import io

import httpx
import numpy as np
import pytest
import soundfile as sf

from app.core.config import get_settings
from app.services import ja_speech, speech, tts
from app.services.storage import LocalStorage
from tests.test_study_reader import _login

class FakeEngine:
    def __init__(self):
        self.synth = 0

    def handler(self, request: httpx.Request) -> httpx.Response:
        p = request.url.path
        if p == "/version":
            return httpx.Response(200, json="0.26.2")
        if p == "/speakers":
            return httpx.Response(200, json=[{"name": "玄野武宏", "styles": [{"name": "ノーマル", "id": 11}]},
                                             {"name": "四国めたん", "styles": [{"name": "ノーマル", "id": 2}]}])
        if p == "/audio_query":
            return httpx.Response(200, json={"speedScale": 1.0, "volumeScale": 1.0, "accent_phrases": []})
        if p == "/synthesis":
            self.synth += 1
            assert request.url.params["speaker"] == "11"
            return httpx.Response(200, content=_wav())
        return httpx.Response(404)


@pytest.fixture
def engine(monkeypatch):
    fake = FakeEngine()
    real = httpx.Client

    def client(*a, **kw):
        kw["transport"] = httpx.MockTransport(fake.handler)
        return real(*a, **kw)

    monkeypatch.setattr(tts.httpx, "Client", client)
    monkeypatch.setattr(get_settings(), "tts_url", "http://tts:50021")
    tts._cache.clear()
    tts._ids.clear()
    yield fake
    tts._cache.clear()
    tts._ids.clear()


def test_tts_not_configured_is_honest(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "tts_url", None)
    _login(client)
    assert client.get("/api/v1/study/tts/status").json() == {"available": False, "reason": "not_configured"}
    r = client.post("/api/v1/study/tts", json={"text": "こんにちは"})
    assert r.status_code == 503 and r.json()["error"]["code"] == "tts_unavailable"


@pytest.fixture
def store(monkeypatch, tmp_path):
    s = LocalStorage(str(tmp_path))
    monkeypatch.setattr(speech.storage, "get_storage", lambda: s)
    speech._mem.clear()
    speech._known.clear()
    yield s
    speech._mem.clear()
    speech._known.clear()


def test_tts_male_default_is_made_once_and_stored(client, engine, store):
    _login(client)
    st = client.get("/api/v1/study/tts/status").json()
    assert st["available"] and st["default_voice"] == "male"
    assert st["voices"][0]["credit"] == "VOICEVOX:玄野武宏"
    for _ in range(2):
        r = client.post("/api/v1/study/tts", json={"text": "今日は文法を勉強しましょう。"})
        assert r.status_code == 200 and r.headers["content-type"] == "audio/mpeg"
        speech._mem.clear()  # seperti setelah deploy: dibaca dari penyimpanan
        tts._cache.clear()
    assert engine.synth == 1
    # Level lain = kecepatan lain, jadi berkasnya sendiri. Jawaban chat tidak disimpan.
    assert client.post("/api/v1/study/tts", json={"text": "今日は文法を勉強しましょう。", "level": "1"}).status_code == 200
    r = client.post("/api/v1/study/tts", json={"text": "いい質問ですね。", "keep": False})
    assert r.headers["content-type"] == "audio/wav" and engine.synth == 3
    assert client.post("/api/v1/study/tts", json={"text": "あ", "level": "9"}).status_code == 422


def test_pace_follows_the_level_for_both_voices():
    pace = [tts.PACE[x] for x in ("5", "4", "3", "2", "1")]
    assert pace == sorted(pace) and len(set(pace)) == 5
    for level, p in tts.PACE.items():
        for voice, v in tts.VOICES.items():
            assert abs(tts.speed_scale(voice, 1, level) * v["natural"] - p) < 0.01  # laki-laki dan perempuan sama cepat
    assert tts.speed_scale("male") == tts.speed_scale("male", 1, "3")


def test_stored_narration_keeps_its_key():
    """Suara klon dibayar sekali (docs/85) dan audio Pembahasan yang sudah ada dipertahankan (docs/185)."""
    clone = speech.clone_voice.PREFIX + "abc"
    assert speech.key_of("こんにちは", "ja", clone).startswith("tts/v1/")
    assert speech.key_of("こんにちは", "ja", "male").startswith("tts/v1/")
    assert tts.speed_scale("male", 1, "narasi") == 0.96


def test_tts_requires_login(client):
    r = client.post("/api/v1/study/tts", json={"text": "こんにちは"})
    assert r.status_code == 401


def test_reading_of_grammar_terms_and_quotes():
    # Istilah tata bahasa didaftarkan dengan bacaan benar, dan jeda di tanda kutip dihapus
    terms = {t[0]: t[1] for t in ja_speech.TERMS}
    assert terms["普通形"].startswith("フツ") and "カタチ" not in terms["普通形"]
    pause = {"text": "、", "vowel": "pau", "vowel_length": 0.3, "pitch": 0.0}

    def ph(text, p=None):
        return {"moras": [{"text": c, "vowel": "o", "vowel_length": 0.1, "pitch": 5.0} for c in text], "accent": 1, "pause_mora": p}

    q = {"accent_phrases": [ph("モノノ", dict(pause)), ph("オ", None), ph("ツケマス")]}
    assert ja_speech.smooth("「ものの」をつけます", q)
    assert all(not p.get("pause_mora") for p in q["accent_phrases"])


def test_dictionary_registered_once(monkeypatch):
    posted = []

    def handler(req):
        if req.url.path == "/user_dict":
            return httpx.Response(200, json={"a": {"surface": ja_speech.TERMS[0][0]}})
        posted.append(req.url.params["surface"])
        return httpx.Response(200, json="id")

    monkeypatch.setattr(get_settings(), "tts_url", "http://tts:50021")
    monkeypatch.setattr(tts, "_terms_at", 0.0)
    c = httpx.Client(transport=httpx.MockTransport(handler))
    tts._ensure_terms(c)
    tts._ensure_terms(c)
    assert len(posted) == len(ja_speech.TERMS) - 1 and ja_speech.TERMS[0][0] not in posted


def _wav(seconds=0.3):
    buf = io.BytesIO()
    t = np.arange(int(24000 * seconds)) / 24000
    sf.write(buf, 0.3 * np.sin(2 * np.pi * 220 * t), 24000, format="WAV")
    return buf.getvalue()


def test_mixed_speech_is_one_stored_file(monkeypatch, tmp_path):
    parts = speech.parts("Pola 「ものの」 artinya walaupun. Lihat 取った.", "id")
    assert [p[1] for p in parts] == [False, True, False, True] and parts[2][0] == "artinya walaupun. Lihat"
    assert parts[-1][2] >= 0.3  # titik setelah kata Jepang = jeda akhir kalimat
    calls = []
    monkeypatch.setattr(tts, "synthesize", lambda t, voice="male", speed=1.0, level=None: calls.append(("ja", t)) or _wav())
    monkeypatch.setattr(speech, "_multi", lambda t, lang, voice, speed=1.0: calls.append((lang, t)) or _wav())
    store = LocalStorage(str(tmp_path))
    monkeypatch.setattr(speech.storage, "get_storage", lambda: store)
    speech._mem.clear()
    a = speech.render("Pola ものの artinya walaupun.", "id")
    n = len(calls)
    assert speech.exists("Pola ものの artinya walaupun.", "id") and not speech.exists("Belum dibuat.", "id")
    speech._mem.clear()  # seperti setelah deploy: hasil dibaca dari penyimpanan, mesin suara tidak dipakai lagi
    assert speech.render("Pola ものの artinya walaupun.", "id") == a and len(calls) == n == 3
    data, rate = sf.read(io.BytesIO(a))
    assert rate == 44100 and 0.9 < len(data) / rate < 2.5


def test_tts_other_language_without_engine_is_honest(client, engine, monkeypatch):
    monkeypatch.setattr(get_settings(), "tts_multi_url", None)
    _login(client)
    assert client.get("/api/v1/study/tts/status").json()["languages"] == ["ja"]
    r = client.post("/api/v1/study/tts", json={"text": "Selamat pagi.", "lang": "id"})
    assert r.status_code == 503


def test_saved_narration_is_voiced_before_waiting_scripts(monkeypatch):
    monkeypatch.setattr(get_settings(), "tts_url", "http://tts:50021")
    monkeypatch.setattr(get_settings(), "tts_multi_url", None)
    monkeypatch.setattr(speech, "_jobs", speech.queue.PriorityQueue())
    monkeypatch.setattr(speech, "_worker", type("W", (), {"is_alive": lambda self: True})())
    monkeypatch.setattr(speech, "exists", lambda t, lang, voice="male": t == "済み。")

    def scene(ja):
        return [{"kind": "points", "say": {"ja": ja, "id": "", "en": ""}}]

    speech.prepare(scene("待っている台本。"))
    speech.prepare(scene("済み。"), urgent=True)
    speech.prepare(scene("新しい説明。"), urgent=True)
    assert [speech._jobs.get()[2] for _ in range(speech._jobs.qsize())] == ["新しい説明。", "待っている台本。"]
