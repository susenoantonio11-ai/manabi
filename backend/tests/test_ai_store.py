"""Hasil AI per teks disimpan permanen dan dipakai semua siswa (docs/135)."""
import threading
import time

import pytest
from fastapi import HTTPException
from sqlalchemy import func, select

from app.ai.providers import get_provider
from app.ai.study_reader import ReaderTranslation
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import AITextResult, AuditLog
from app.services import ai_service, ai_store
from tests.conftest import register

TEXT = "図書館のお知らせ\n図書館は、来週休みます。本を返してください。"
READER = "/api/v1/study/reader"


@pytest.fixture
def ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    ai_store._partial.clear()
    yield
    ai_store._partial.clear()
    get_provider.cache_clear()


def _calls(db):
    db.expire_all()
    return db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action == ai_service.AI_CALL))


def _translate(client, lang="id", text=TEXT):
    r = client.post(READER, json={"text": text, "translate": True, "lang": lang})
    assert r.status_code == 200, r.text
    return [s["translation"] for s in r.json()["sentences"]]


def test_second_student_costs_nothing_even_when_ai_is_off(client, ai, db, monkeypatch):
    register(client, email="satu@example.com")
    first = _translate(client)
    explained = client.post("/api/v1/study/explain", json={"text": TEXT}).json()
    assert _calls(db) == 2
    # Siswa lain, dan AI sudah mati: jawabannya tetap ada karena dari database, bukan memori proses
    client.cookies.clear()
    register(client, email="dua@example.com")
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    assert _translate(client) == first
    assert client.post("/api/v1/study/explain", json={"text": TEXT}).json() == explained
    assert _calls(db) == 2
    assert client.post(READER, json={"text": TEXT, "translate": True, "lang": "en"}).status_code == 503


def test_other_language_or_text_is_made_separately(client, ai, db):
    register(client)
    _translate(client)
    _translate(client, "en")
    _translate(client, text="別の文です。")
    assert _calls(db) == 3
    assert {(x.kind, x.lang) for x in db.scalars(select(AITextResult))} == {("reader_translate", "id"), ("reader_translate", "en")}


def test_incomplete_translation_is_not_kept_forever(client, ai, db, monkeypatch):
    register(client)
    real, sent = ai_service._call, []

    def short(*a, **kw):
        sent.append(1)
        _, usage = real(*a, **kw)
        return ReaderTranslation(translations=["satu", "dua"]), usage

    monkeypatch.setattr(ai_service, "_call", short)
    assert _translate(client) == ["satu", "dua", None]
    assert _translate(client) == ["satu", "dua", None] and len(sent) == 1  # tidak dibayar lagi di kunjungan berikutnya
    assert db.scalar(select(func.count()).select_from(AITextResult)) == 0
    ai_store._partial.clear()  # server dimulai ulang
    monkeypatch.setattr(ai_service, "_call", real)
    assert all(_translate(client))
    assert db.scalar(select(func.count()).select_from(AITextResult)) == 1


def test_whole_class_opening_together_calls_ai_once():
    made, got = [], []

    def make():
        made.append(1)
        time.sleep(0.3)
        return {"text": "hasil"}, "mock", True

    def student():
        with SessionLocal() as s:
            got.append(ai_store.once(s, "uji", "v1", "id", ["teks"], make))
            s.commit()

    threads = [threading.Thread(target=student) for _ in range(5)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(made) == 1 and got == [{"text": "hasil"}] * 5


def test_waiting_too_long_is_told_honestly(monkeypatch):
    monkeypatch.setattr(ai_store, "WAIT", "200ms")
    with SessionLocal() as first, SessionLocal() as second:
        ai_store.once(first, "uji", "v1", "id", ["lama"], lambda: ({"text": "x"}, None, True))
        with pytest.raises(HTTPException) as e:
            ai_store.once(second, "uji", "v1", "id", ["lama"], lambda: pytest.fail("AI tidak boleh dipanggil dua kali"))
        assert e.value.status_code == 503 and e.value.detail["code"] == "ai_busy"
        first.commit()
        assert ai_store.once(second, "uji", "v1", "id", ["lama"], lambda: pytest.fail("sudah tersimpan")) == {"text": "x"}
