"""Kamus dan buku catatan Smart Classroom (docs/121)."""
import pytest

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import DictionaryGloss, VocabExample, Vocabulary
from app.models.enums import ContentOrigin
from tests.conftest import register

API = "/api/v1/study"


@pytest.fixture
def ai(monkeypatch):
    def use(name):
        monkeypatch.setattr(get_settings(), "ai_provider", name)
        get_provider.cache_clear()
    yield use
    get_provider.cache_clear()


@pytest.fixture
def words(db):
    v = Vocabulary(lemma="食べる", reading="たべる", romaji="taberu", meaning_id="makan", meaning_id_origin=ContentOrigin.AI_GENERATED,
                   meanings_en=["to eat"], part_of_speech="verb", pos=["verb"], jlpt_level=5, origin=ContentOrigin.SOURCE)
    db.add(v)
    db.flush()
    db.add(VocabExample(vocabulary_id=v.id, sentence_ja="私はケーキを食べます。", translation_en="I eat cake.", source="tatoeba"))
    db.commit()


def test_board_words_and_search(client, words):
    register(client)
    out = client.post(f"{API}/dictionary/board", json={"text": "ここで写真を撮らないでください。\nケーキを食べました。", "lang": "id"})
    assert out.status_code == 200, out.text
    items = {x["word"]: x for x in out.json()["items"]}
    assert {"写真", "撮る", "食べる"} <= set(items)
    assert items["撮る"]["reading"] == "とる" and items["撮る"]["romaji"] == "toru"
    assert items["食べる"]["meaning"] == "makan" and items["食べる"]["ai"] is True
    assert items["食べる"]["example"]["romaji"] == "watashi wa keeki o tabemasu"
    # Kata kana mengikuti arti di pelajarannya: あめ = hujan, bukan permen
    out = client.post(f"{API}/dictionary/board", json={"text": "あめ\nいけ", "lang": "en", "hints": {"あめ": "rain / candy", "いけ": "pond"}})
    assert [x["word"] for x in out.json()["items"]] == ["雨", "池"], out.text
    # Belum ada terjemahan: kosong, bukan tebakan
    assert items["写真"]["meaning"] is None and items["写真"]["en"]

    def first(q, lang="id"):
        return [x["word"] for x in client.get(f"{API}/dictionary", params={"q": q, "lang": lang}).json()["items"]]
    assert first("食べる")[0] == "食べる"
    assert first("taberu")[0] == "食べる"
    assert "食べる" in first("makan")
    assert "食べる" in first("to eat", "en")[:3]
    assert first("tidakadakataini") == []


def test_translation_is_made_once_for_everyone(client, words, ai, db):
    register(client)
    ai("none")
    body = {"words": [["食べる", "たべる"], ["写真", "しゃしん"]], "lang": "vi"}
    assert client.post(f"{API}/dictionary/translate", json=body).status_code == 503
    ai("mock")
    out = client.post(f"{API}/dictionary/translate", json=body).json()["items"]
    assert out[0]["meaning"].startswith("[MOCK]") and out[0]["ai"] and out[0]["example"]["translation"] == "[MOCK] terjemahan contoh"
    ai("none")  # sudah tersimpan, jadi tidak memanggil AI lagi
    assert client.post(f"{API}/dictionary/translate", json=body).json()["items"] == out
    assert db.query(DictionaryGloss).count() == 2
    # Inggris langsung dari kamus, tanpa AI
    en = client.post(f"{API}/dictionary/translate", json={**body, "lang": "en"}).json()["items"]
    assert en[0]["meaning"] == "to eat" and en[0]["ai"] is False


def test_notes_belong_to_one_student(client):
    register(client)
    note = {"course": "grammar", "lesson_key": "grammar:1", "title": "〜ないでください", "href": "/grammar/learn?point=1",
            "page": {"form": "ない形 + でください", "sentence": "食べないでください。", "wrong": [{"q": "入る", "a": "入らないで"}], "steps": ["goal", "form"]}}
    assert client.get(f"{API}/notes/one", params={"key": "grammar:1"}).status_code == 204
    first = client.put(f"{API}/notes", json=note)
    assert first.status_code == 200, first.text
    assert first.json()["finished_at"] is None
    done = client.put(f"{API}/notes", json={**note, "finished": True}).json()
    assert done["finished_at"] and done["page"]["wrong"] == [{"q": "入る", "a": "入らないで"}]
    # Dibuka lagi tanpa "finished": tanggal selesainya tidak hilang
    assert client.put(f"{API}/notes", json=note).json()["finished_at"] == done["finished_at"]
    assert [x["lesson_key"] for x in client.get(f"{API}/notes", params={"course": "grammar"}).json()] == ["grammar:1"]
    assert client.put(f"{API}/notes", json={**note, "href": "https://luar.example"}).status_code == 422
    assert client.put(f"{API}/notes", json={**note, "href": "//luar.example"}).status_code == 422
    client.post("/api/v1/auth/logout")
    register(client, email="lain@example.com")
    assert client.get(f"{API}/notes", params={"course": "grammar"}).json() == []


def test_note_keeps_the_drawing(client):
    """Coret bebas (docs/155) tersimpan di catatan dan tidak hilang oleh tab lama yang belum mengenalnya."""
    register(client)
    note = {"course": "grammar", "lesson_key": "grammar:2", "title": "〜以上（は）", "href": "/grammar/learn?point=2"}
    drawing = [{"t": "ink", "p": [10, 20, 30, 40]}, {"t": "eraser", "p": [5, 5]}]

    def save(page):
        return client.put(f"{API}/notes", json={**note, "page": page})

    assert save({"drawing": drawing}).json()["page"]["drawing"] == drawing
    assert save({"free": "catatan"}).json()["page"]["drawing"] == drawing
    assert save({"drawing": []}).json()["page"]["drawing"] == []
    assert save({"drawing": [{"t": "ink", "p": [1201, 0]}]}).status_code == 422
    assert save({"drawing": [{"t": "ink", "p": [1200, 2400]}]}).status_code == 200
    assert save({"drawing": [{"t": "ink", "p": [0, 6001]}]}).status_code == 422
    assert save({"drawing": [{"t": "ink", "p": [1] * 4000}] * 8}).status_code == 422


def test_saved_notes_reach_the_notebook(client):
    """docs/184: tulisan yang belum disimpan tetap draf, My Learning memuat isi saat terakhir disimpan."""
    register(client)
    base = {"course": "grammar", "lesson_key": "grammar:3", "title": "〜ようになる", "href": "/grammar/learn?level=4"}
    drawing = [{"t": "ink", "p": [10, 20, 30, 40]}]

    def put(page, **more):
        r = client.put(f"{API}/notes", json={**base, "page": page, **more})
        assert r.status_code == 200, r.text
        return r.json()

    def book():
        return client.get(f"{API}/notebook").json()

    def one():
        return client.get(f"{API}/notebook/one", params={"key": "grammar:3"})

    draft = put({"free": "satu", "drawing": drawing})
    assert draft["saved_at"] is None and draft["changed"] is True
    assert book() == [] and one().status_code == 204
    saved = put({"free": "satu", "drawing": drawing}, save=True)
    assert saved["saved_at"] and saved["changed"] is False and saved["finished_at"] is None
    assert [(x["lesson_key"], x["page"]["free"], x["page"]["drawing"]) for x in book()] == [("grammar:3", "satu", [])]
    assert one().json()["page"]["drawing"] == drawing
    # Langkah papan yang dibuka bukan tulisan baru, kalimat baru iya
    assert put({"free": "satu", "drawing": drawing, "steps": ["goal"]})["changed"] is False
    later = put({"free": "dua", "drawing": drawing})
    assert later["changed"] is True and later["saved_at"] == saved["saved_at"]
    assert book()[0]["page"]["free"] == "satu"
    # "Simpan dan selesai" juga menyimpan
    assert put({"free": "dua"}, finished=True)["changed"] is False
    assert book()[0]["page"]["free"] == "dua" and one().json()["page"]["drawing"] == drawing
    client.post("/api/v1/auth/logout")
    register(client, email="lain@example.com")
    assert book() == [] and one().status_code == 204
