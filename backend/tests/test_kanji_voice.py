"""Suara bacaan di Kanji Flashcard (docs/174)."""
import threading

import pytest

from app.services import kanji_voice, speech, tts
from app.services.storage import LocalStorage
from tests.conftest import register
from tests.test_kanji_library_api import API, kanji  # noqa: F401
from tests.test_tts import _wav


@pytest.mark.parametrize(("kun", "on", "said"), [
    (["した", "しも", "もと", "さ.げる"], ["カ", "ゲ"], "した、しも、もと、カ、ゲ"),  # paling banyak tiga, seperti di kartu
    (["ひと-", "ひと.つ"], ["イチ", "イツ"], "ひとつ、イチ、イツ"),
    (["-ば.れ"], [], "ばれ"),
    (["はは"], ["ボ"], "ハハ、ボ"),  # は bukan partikel
    (["かべ"], ["ヘキ"], "かべ、へき"),
    (["す.む"], ["ジュウ", "ヂュウ"], "すむ、ジュウ、ジュウ"),
    ([], [], ""),
])
def test_only_the_readings_on_the_card(kun, on, said):
    assert kanji_voice.text_of(kun, on) == said


def test_voice_is_made_once_for_everyone(client, kanji, monkeypatch, tmp_path):  # noqa: F811
    assert client.get(f"{API}/kanji/日/voice").status_code == 401
    register(client)
    said = []
    monkeypatch.setattr(tts, "synthesize", lambda t, voice="male", speed=1.0, level=None: said.append(t) or _wav())
    monkeypatch.setattr(speech.storage, "get_storage", lambda s=LocalStorage(str(tmp_path)): s)
    speech._mem.clear()
    r = client.get(f"{API}/kanji/日/voice")
    assert r.status_code == 200 and r.headers["content-type"] == "audio/mpeg" and len(r.content) > 500
    speech._mem.clear()  # seperti setelah deploy
    assert client.get(f"{API}/kanji/日/voice").content == r.content
    assert said == [kanji_voice.text_of(kanji["日"]["kun"], kanji["日"]["on"])]
    assert client.get(f"{API}/kanji/鿿/voice").status_code == 404


def test_server_voice_off_is_honest(client, kanji, monkeypatch, tmp_path):  # noqa: F811
    register(client)

    def off(*a, **k):
        raise tts.TTSUnavailable("mati")

    monkeypatch.setattr(tts, "synthesize", off)
    monkeypatch.setattr(speech.storage, "get_storage", lambda s=LocalStorage(str(tmp_path)): s)
    speech._mem.clear()
    r = client.get(f"{API}/kanji/日/voice")
    assert r.status_code == 503 and r.json()["error"]["code"] == "tts_unavailable"


def test_busy_engine_never_queues_everyone(monkeypatch, tmp_path):
    monkeypatch.setattr(speech.storage, "get_storage", lambda s=LocalStorage(str(tmp_path)): s)
    monkeypatch.setattr(tts, "synthesize", lambda t, voice="male", speed=1.0, level=None: _wav())
    monkeypatch.setattr(kanji_voice, "_making", threading.BoundedSemaphore(1))
    speech._mem.clear()
    done = kanji_voice.audio("ひ")
    kanji_voice._making.acquire()
    assert kanji_voice.audio("ひ") == done  # yang sudah tersimpan tetap langsung diberikan
    with pytest.raises(tts.TTSUnavailable):
        kanji_voice.audio("つき")
    kanji_voice._making.release()
    assert kanji_voice.audio("つき")
