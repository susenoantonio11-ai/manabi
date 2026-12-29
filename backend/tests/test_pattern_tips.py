"""コツ setiap pola kalimat: ditulis AI dari materinya, diperiksa ulang, dan baru dilihat siswa setelah disetujui (docs/153)."""
import uuid

import pytest
from sqlalchemy import delete

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import GrammarPattern, LessonExplainer, PatternTip
from app.models.enums import ContentOrigin, VerificationStatus
from app.services import pattern_tips as svc
from app.services.explainer_service import material_text
from app.services.video_download import _film_key
from tests.conftest import register, register_admin

URL = "/api/v1/admin/pattern-tips"
STUDENT = "/api/v1/study/explainers"
JFT = "lesson:jft-a2-1"
MATERIAL = {"title": "～ています", "text": "Kegiatan yang sedang berlangsung.", "examples": [{"ja": "今、食べています。", "id": "Sekarang sedang makan."}]}


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


@pytest.fixture(autouse=True)
def _no_seed(db):
    db.execute(delete(GrammarPattern))
    db.commit()


def _g(db, pattern, level=4, **kw):
    kw = {"meaning_id": "arti", "formation": "動詞て形 + も", "examples": [{"ja": "ここで写真を撮ってもいいです。", "id": "Boleh memotret di sini."}], **kw}
    g = GrammarPattern(pattern=pattern, reading=pattern, jlpt_level=level, origin=ContentOrigin.USER, verification_status=VerificationStatus.VERIFIED, **kw)
    db.add(g)
    db.commit()
    return f"grammar:{g.id}"


def _ok(r):
    assert r.status_code == 200, r.text
    return r.json()


def _cell(o, level):
    return next(c for c in o["cells"] if c["level"] == level)


def _tips(client, *keys):
    return _ok(client.get(f"{STUDENT}/tips", params={"key": list(keys)}))


def _version(client, key):
    return _ok(client.get(f"{STUDENT}/version", params={"key": key}))["version"]


def test_admin_only(client, db):
    register(client)
    key = _g(db, "～てもいい")
    for method, path in (("get", ""), ("get", "/drafts"), ("post", "/write"), ("post", "/stop"), ("post", "/approve"), ("get", f"/one?key={key}"),
                         ("put", "/one"), ("post", "/one/rewrite"), ("delete", f"/one?key={key}")):
        assert getattr(client, method)(URL + path).status_code == 403, path


def test_write_review_approve(client, db, mock_ai):
    register_admin(client)
    good, doubt = _g(db, "～てもいい"), _g(db, "～そうだ", formation="普通形 + そうだ")
    thin, other = _g(db, "～ばかり", formation="", examples=[]), _g(db, "～わけだ", level=3)
    before = _version(client, good)
    o = _ok(client.get(URL))
    assert (_cell(o, 4)["total"], _cell(o, 4)["todo"], _cell(o, 4)["thin"], _cell(o, 4)["live"], _cell(o, 3)["total"]) == (3, 2, 1, 0, 1)

    assert _ok(client.post(f"{URL}/write", json={"level": 4, "count": 50}))["working"] == 2
    o = _ok(client.get(URL))
    assert (o["working"], o["ready"], o["failed"], _cell(o, 4)["open"]) == (0, 2, 0, 1), o["error"]
    page = _ok(client.get(f"{URL}/drafts"))
    assert page["total"] == 2 and page["good"] == [good]
    look = _ok(client.get(f"{URL}/drafts?show=look"))["items"]
    assert [(x["key"], x["review"]["state"], bool(x["review"]["problem"])) for x in look] == [(doubt, "differ", True)]
    # Belum disetujui: tidak ada yang sampai ke siswa
    assert _tips(client, good, doubt) == [] and _version(client, good) == before

    assert _ok(client.post(f"{URL}/approve", json={"keys": page["good"]})) == {"approved": 1, "skipped": []}
    (tip,) = _tips(client, good, doubt)
    assert tip["key"] == good and "～てもいい" in tip["id"] and tip["ja"] and tip["en"]
    assert _version(client, good) != before
    assert _cell(_ok(client.get(URL)), 4)["live"] == 1
    assert _ok(client.post(f"{URL}/approve", json={"keys": [good]}))["skipped"][0]["code"] == "gone"

    # Menulis lagi yang sudah tampil: siswa tetap melihat yang lama sampai penggantinya disetujui
    client.put(f"{URL}/one", json={"key": good, "content": {"id": "Tulisan guru."}})
    assert _tips(client, good)[0]["id"] == "Tulisan guru."
    d = _ok(client.post(f"{URL}/one/rewrite", json={"key": good}))
    assert d["status"] == "ready" and d["live"]["id"] == "Tulisan guru." and _tips(client, good)[0]["id"] == "Tulisan guru."
    assert client.delete(f"{URL}/one", params={"key": good}).status_code == 204     # draf dibuang, yang tampil tetap
    assert _ok(client.get(f"{URL}/one", params={"key": good}))["status"] == "done" and _tips(client, good)
    assert client.delete(f"{URL}/one", params={"key": good}).status_code == 204     # ditarik dari siswa
    assert _tips(client, good) == []

    # Materi belum cukup: AI tidak menulis, guru tetap bisa
    assert client.post(f"{URL}/one/rewrite", json={"key": thin}).json()["error"]["code"] == "material_thin"
    d = _ok(client.put(f"{URL}/one", json={"key": thin, "content": {"id": " Lihat bentuk — sebelumnya; hati-hati. "}}))
    assert d["content"]["id"] == "Lihat bentuk, sebelumnya, hati-hati." and d["status"] == "ready" and not d["by_ai"]
    assert _ok(client.post(f"{URL}/approve", json={"keys": [thin]}))["approved"] == 1
    assert client.put(f"{URL}/one", json={"key": thin, "content": {"id": ""}}).status_code == 422
    assert _tips(client, other) == []


def test_approve_every_selected_draft(client, db, mock_ai):
    """"Pilih semua" di meja コツ: yang diragukan AI ikut bila admin memilihnya, dan daftar sebesar satu halaman diterima sekali kirim."""
    register_admin(client)
    keys = [_g(db, "～てもいい"), _g(db, "～そうだ", formation="普通形 + そうだ")]
    _ok(client.post(f"{URL}/write", json={"level": 4, "count": 50}))
    assert _ok(client.get(f"{URL}/drafts"))["good"] == keys[:1]
    gone = [f"grammar:{uuid.uuid4()}" for _ in range(598)]
    out = _ok(client.post(f"{URL}/approve", json={"keys": keys + gone}))
    assert out["approved"] == 2 and {x["code"] for x in out["skipped"]} == {"gone"} and len(_tips(client, *keys)) == 2
    assert client.post(f"{URL}/approve", json={"keys": [*keys, *gone, JFT]}).status_code == 422


def test_changed_material_blocks_approval(client, db, mock_ai):
    register_admin(client)
    key = _g(db, "～てもいい")
    _ok(client.post(f"{URL}/one/rewrite", json={"key": key}))
    g = db.get(GrammarPattern, uuid.UUID(key.partition(":")[2]))
    g.formation = "動詞て形 + もいい"
    db.commit()
    assert _ok(client.get(f"{URL}/one", params={"key": key}))["changed"]
    assert _ok(client.get(f"{URL}/drafts"))["good"] == []
    assert _ok(client.post(f"{URL}/approve", json={"keys": [key]}))["skipped"][0]["code"] == "changed"


def test_self_write_and_stop(client, db, mock_ai):
    register_admin(client)
    key = _g(db, "～ばかり", formation="", examples=[])
    assert client.post(f"{URL}/write", json={"count": 10}).json()["error"]["code"] == "nothing_to_write"
    assert _ok(client.post(f"{URL}/write", json={"count": 10, "ai": False}))["ready"] == 1
    assert _ok(client.post(f"{URL}/approve", json={"keys": [key]}))["skipped"][0]["code"] == "empty"
    db.add(PatternTip(target_key=_g(db, "～まま"), status="queued", content={}))
    db.commit()
    assert _ok(client.post(f"{URL}/stop"))["working"] == 0


def test_jft_lesson(client, db, mock_ai):
    register_admin(client)
    assert client.put(f"{URL}/one", json={"key": "kanji:見", "content": {"id": "x"}}).status_code == 422
    assert client.post(f"{URL}/one/rewrite", json={"key": JFT}).json()["error"]["code"] == "material_required"
    o = _ok(client.post(f"{URL}/write", json={"count": 10, "lessons": [{"key": JFT, "material": MATERIAL}]}))
    assert o["working"] == 1
    assert _ok(client.get(URL))["jft"] == {JFT: "ready"}
    (x,) = _ok(client.get(f"{URL}/drafts"))["items"]
    assert (x["pattern"], x["level"], x["review"]["state"]) == ("～ています", None, "match")
    _ok(client.post(f"{URL}/approve", json={"keys": [JFT]}))
    assert _ok(client.get(URL))["jft"] == {JFT: "live"} and _tips(client, JFT)[0]["ja"]


def test_quote_outside_material_is_doubted():
    text = {"id": "Bedakan dengan 食べ放題 di soal.", "en": "x", "ja": "x"}
    assert svc._strange(text, "Pola: ～てもいい\nContoh: 写真を撮ってもいい") == "食べ放題"
    assert svc._strange({**text, "id": "Lihat 写真を撮って sebelum もいい."}, "Contoh: 写真を撮ってもいい") is None


def test_every_board_uses_the_current_tip(client, db, mock_ai):
    """Naskah lama tidak dibuat ulang: コツ dibaca saat papan dibuka, dan naskah baru ikut mengucapkannya."""
    register_admin(client)
    key = _g(db, "～てもいい")
    r = client.post("/api/v1/admin/explainers", json={"key": key, "modes": ["quick"]})
    assert r.status_code == 202, r.text
    (x,) = r.json()
    eid = x["id"]
    out = _ok(client.get(f"/api/v1/admin/explainers/{eid}"))
    assert any("コツ" in i["message"] and i["level"] == "warn" for i in out["issues"])
    _ok(client.post(f"/api/v1/admin/explainers/{eid}/approve"))
    assert _ok(client.get(STUDENT, params={"key": key}))[0]["source"]["tip"] is None
    client.put(f"{URL}/one", json={"key": key, "content": {"id": "Cari bentuk て.", "ja": "て形を見ましょう。"}})
    assert _ok(client.get(STUDENT, params={"key": key}))[0]["source"]["tip"] is None    # masih draf
    _ok(client.post(f"{URL}/approve", json={"keys": [key]}))
    assert _ok(client.get(STUDENT, params={"key": key}))[0]["source"]["tip"] == {"id": "Cari bentuk て.", "en": "", "ja": "て形を見ましょう。"}
    out = _ok(client.get(f"/api/v1/admin/explainers/{eid}"))
    assert not any("コツ" in i["message"] for i in out["issues"]) and not out["stale"]
    db.expire_all()
    assert not (db.get(LessonExplainer, uuid.UUID(eid)).source.get("tip"))      # naskah tersimpan tidak disentuh
    s = _ok(client.post("/api/v1/admin/explainers/source", json={"key": key}))["source"]
    assert "KOTSU: Cari bentuk て. | て形を見ましょう。" in material_text(s)


def test_film_is_remade_when_tip_changes():
    class X:
        id, video_key, lang, source, scenes, captions = "1", "k", "id", {"title": "a"}, [], []
    assert _film_key(X, "l", None) != _film_key(X, "l", {"id": "a", "en": "", "ja": ""})
