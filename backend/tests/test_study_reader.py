import pytest

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.services import study_reader
from tests.conftest import register

TEXT = "図書館のお知らせ\n図書館は、来週休みます。本を返してください。"


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


@pytest.fixture
def no_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


def _login(client, promote_admin=True):
    from tests.conftest import promote
    register(client, email="reader@example.com")
    if promote_admin:
        promote("reader@example.com")
    client.post("/api/v1/auth/login", json={"email": "reader@example.com", "password": "Password123"})


def test_split_sentences_keeps_paragraphs():
    s = study_reader.split_sentences(TEXT)
    assert [x["ja"] for x in s] == ["図書館のお知らせ", "図書館は、来週休みます。", "本を返してください。"]
    assert [x["para"] for x in s] == [0, 1, 1]


def test_reader_furigana_without_ai(client, no_ai):
    _login(client)
    r = client.post("/api/v1/study/reader", json={"text": TEXT})
    assert r.status_code == 200, r.text
    sents = r.json()["sentences"]
    assert len(sents) == 3 and all(x["translation"] is None for x in sents)
    assert "".join(t["r"] or t["s"] for t in sents[0]["tokens"]).startswith("としょかん")
    # Terjemahan butuh AI: tanpa AI jawabannya jujur 503
    r = client.post("/api/v1/study/reader", json={"text": TEXT, "translate": True})
    assert r.status_code == 503 and r.json()["error"]["code"] == "ai_not_configured"


def test_reader_translation_and_explain_with_ai(client, mock_ai):
    _login(client)
    r = client.post("/api/v1/study/reader", json={"text": TEXT, "translate": True, "lang": "en"})
    assert r.status_code == 200, r.text
    sents = r.json()["sentences"]
    assert [x["translation"] for x in sents] == [f"[MOCK] Terjemahan kalimat {i}." for i in (1, 2, 3)]
    assert sents[1]["ja"] == "図書館は、来週休みます。"  # teks asli tetap ada
    r = client.post("/api/v1/study/explain", json={"text": TEXT})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["grammar"][0]["pattern"] == "〜ため" and body["tips"]


def test_nihon_reading_follows_classroom_usage():
    from app.services import furigana
    assert furigana.reading_text(furigana.tokens("今日も日本語を勉強しましょう。")).startswith("きょうもにほんご")
    assert "にっぽん" not in furigana.reading_text(furigana.tokens("日本の文化"))
