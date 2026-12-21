import httpx
import pytest

from app.core.config import get_settings
from app.services import tts
from tests.test_study_reader import _login

WAV = b"RIFF" + b"\0" * 60


class FakeEngine:
    def __init__(self):
        self.synth = 0

    def handler(self, request: httpx.Request) -> httpx.Response:
        p = request.url.path
        if p == "/version":
            return httpx.Response(200, json="0.26.2")
        if p == "/speakers":
            return httpx.Response(200, json=[{"name": "玄野武宏", "styles": [{"name": "ノーマル", "id": 11}]},
                                             {"name": "冥鳴ひまり", "styles": [{"name": "ノーマル", "id": 14}]}])
        if p == "/audio_query":
            return httpx.Response(200, json={"speedScale": 1.0, "volumeScale": 1.0, "accent_phrases": []})
        if p == "/synthesis":
            self.synth += 1
            assert request.url.params["speaker"] == "11"
            return httpx.Response(200, content=WAV)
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


def test_tts_male_default_wav_and_cache(client, engine):
    _login(client)
    st = client.get("/api/v1/study/tts/status").json()
    assert st["available"] and st["default_voice"] == "male"
    assert st["voices"][0]["credit"] == "VOICEVOX:玄野武宏"
    for _ in range(2):
        r = client.post("/api/v1/study/tts", json={"text": "今日は文法を勉強しましょう。"})
        assert r.status_code == 200 and r.headers["content-type"] == "audio/wav"
        assert r.content == WAV
    assert engine.synth == 1  # kalimat yang sama dari cache


def test_tts_requires_login(client):
    r = client.post("/api/v1/study/tts", json={"text": "こんにちは"})
    assert r.status_code == 401
