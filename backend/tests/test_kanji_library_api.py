"""API Kanji Library per level JLPT (subset dataset asli supaya cepat)."""
import pytest

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.seed import kanji_seed
from tests.conftest import register

API = "/api/v1/kanji-library"
PER_LEVEL = 12


@pytest.fixture
def kanji(db):
    data = kanji_seed.load()
    keep, seen = [], {}
    must = {"祭", "分", "日", "一"}
    for e in data["entries"]:
        lv = e["level"] or 0
        if e["c"] in must or seen.get(lv, 0) < PER_LEVEL:
            keep.append(e)
            seen[lv] = seen.get(lv, 0) + 1
    kanji_seed.seed_kanji(db, {"meta": data["meta"], "entries": keep})
    db.commit()
    return {e["c"]: e for e in keep}


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


def test_overview_and_levels(client, kanji):
    register(client)
    ov = client.get(f"{API}/overview").json()
    assert [lv["level"] for lv in ov["levels"]] == [5, 4, 3, 2, 1, 0]
    n5 = ov["levels"][0]
    assert n5["total"] == sum(1 for e in kanji.values() if e["level"] == 5)
    assert n5["studied"] == 0 and n5["not_studied"] == n5["total"] and n5["progress_pct"] == 0
    assert ov["outside_total"] >= 1 and "bukan daftar resmi" in ov["level_note"]
    assert "Waller" in ov["attribution"]


def test_list_filters_and_sort(client, kanji):
    register(client)
    r = client.get(f"{API}/kanji", params={"level": 2}).json()
    assert r["total"] == sum(1 for e in kanji.values() if e["level"] == 2)
    assert all(c["level"] == 2 for c in r["items"])
    freqs = [c["frequency"] or 9999 for c in r["items"]]
    assert freqs == sorted(freqs)
    by_strokes = client.get(f"{API}/kanji", params={"level": 2, "sort": "strokes"}).json()["items"]
    assert [c["stroke_count"] for c in by_strokes] == sorted(c["stroke_count"] for c in by_strokes)
    only = client.get(f"{API}/kanji", params={"level": 2, "strokes_min": 11, "strokes_max": 11}).json()["items"]
    assert only and all(c["stroke_count"] == 11 for c in only)
    # pencarian: karakter, arti Inggris, bacaan kana, romaji
    assert client.get(f"{API}/kanji", params={"level": -1, "q": "祭"}).json()["items"][0]["character"] == "祭"
    assert "祭" in [c["character"] for c in client.get(f"{API}/kanji", params={"level": -1, "q": "まつ"}).json()["items"]]
    assert "祭" in [c["character"] for c in client.get(f"{API}/kanji", params={"level": -1, "q": "matsuri"}).json()["items"]]
    assert "日" in [c["character"] for c in client.get(f"{API}/kanji", params={"level": -1, "q": "day"}).json()["items"]]
    # di luar daftar Waller: tanpa level
    out = client.get(f"{API}/kanji", params={"level": 0}).json()["items"]
    assert "分" in [c["character"] for c in out] and all(c["level"] is None for c in out)


def test_detail_has_sources_and_no_fake_indonesian(client, kanji):
    register(client)
    d = client.get(f"{API}/kanji/祭").json()
    assert d["level"] == 2 and d["stroke_count"] == 11 and d["radical"] == "示"
    assert d["on"][0]["reading"] == "サイ" and d["on"][0]["romaji"] == "sai"
    assert d["words"] and d["words"][0]["source"] == "jmdict" and d["sentences"][0]["source"] == "tatoeba"
    assert d["meaning_id"] is None and d["words"][0]["id"] is None
    assert d["stroke"]["asset_path"] == "/kanjivg/0796d.json" and d["stroke"]["matches_reference"]
    assert {ls["source"] for ls in d["level_sources"]} == {"waller", "jisho_check", "kanjidic2_old_jlpt"}
    assert {"kanjidic2", "jmdict", "kanjivg", "waller"} <= {s["code"] for s in d["sources"]}
    assert client.get(f"{API}/kanji/x").status_code == 404


def test_status_bookmark_progress_per_level(client, kanji):
    register(client)
    assert client.post(f"{API}/kanji/日/status", json={"status": "mastered"}).json()["status"] == "mastered"
    assert client.post(f"{API}/kanji/一/status", json={"status": "review"}).json()["status"] == "review"
    assert client.post(f"{API}/kanji/祭/status", json={"status": "learning"}).json()["status"] == "learning"
    assert client.post(f"{API}/kanji/祭/bookmark", json={"bookmarked": True}).json()["bookmarked"] is True
    ov = client.get(f"{API}/overview").json()
    n5 = next(lv for lv in ov["levels"] if lv["level"] == 5)
    n2 = next(lv for lv in ov["levels"] if lv["level"] == 2)
    assert n5["mastered"] == 1 and n5["review"] == 1 and n5["studied"] == 2
    assert n2["learning"] == 1 and n2["bookmarked"] == 1 and n5["progress_pct"] > 0
    assert ov["bookmarked"] == 1
    assert [c["character"] for c in client.get(f"{API}/kanji", params={"level": 5, "status": "review"}).json()["items"]] == ["一"]
    assert client.post(f"{API}/kanji/一/status", json={"status": "not_started"}).json()["status"] == "not_started"
    # Satu kartu per kanji (tidak duplikat walau statusnya diubah berkali-kali)
    cards = client.get("/api/v1/cards", params={"kind": "kanji"})
    if cards.status_code == 200 and isinstance(cards.json(), dict) and "items" in cards.json():
        assert len([c for c in cards.json()["items"] if c["term"] == "祭"]) == 1


def test_review_quiz_and_wrong_answers(client, kanji):
    register(client)
    r = client.post(f"{API}/kanji/日/review", json={"grade": "again", "mode": "meaning"}).json()
    assert r["status"] == "review"
    r = client.post(f"{API}/kanji/一/review", json={"grade": "good"}).json()
    assert r["status"] == "learning" and r["interval_days"] == 1
    q = client.get(f"{API}/quiz", params={"level": 5, "mode": "meaning", "n": 5, "seed": 1}).json()
    assert len(q["questions"]) == 5
    for x in q["questions"]:
        assert len(x["options"]) == 4 and len(set(x["options"])) == 4 and 0 <= x["answer_index"] < 4
    wrong = client.get(f"{API}/quiz", params={"level": 5, "mode": "reading", "source": "wrong"}).json()
    assert wrong["pool"] == 1 and wrong["questions"][0]["character"] == "日"
    st = client.get(f"{API}/study", params={"level": 5, "source": "due"}).json()
    assert st["total_due"] == 1 and st["items"][0]["character"] == "日"


def test_flashcard_page(client, kanji):
    """Jarak hari di tombol sama dengan jadwal yang tersimpan, kartu yang sudah dilihat dilewati, dan daftar sering lupa."""
    register(client)

    def cards(**params):
        return {c["character"]: c for c in client.get(f"{API}/study", params={"level": 5, "limit": 50, **params}).json()["items"]}

    def review(ch, grade):
        return client.post(f"{API}/kanji/{ch}/review", json={"grade": grade}).json()

    assert cards()["日"]["srs"] is None
    for days in (1, 6, 15, 38):
        srs = cards()["日"]["srs"]
        assert srs is None or srs["next_days"] == days
        assert review("日", "good")["interval_days"] == days
    assert client.get(f"{API}/forgotten").json() == []
    review("一", "again")
    assert client.get(f"{API}/forgotten").json() == []
    review("一", "again")
    assert cards()["一"]["srs"]["next_days"] == 1
    assert [c["character"] for c in client.get(f"{API}/forgotten").json()] == ["一"]
    # Ingat sesudah lupa: tidak perlu diulang lagi hari ini, tetapi tetap tercatat sering lupa
    assert review("一", "good")["status"] == "learning"
    assert "一" not in cards(source="due") and client.get(f"{API}/forgotten").json()[0]["status"] == "learning"
    everything = cards()
    assert set(cards(exclude="日一")) == set(everything) - {"日", "一"}
    assert set(cards(shuffle=True)) == set(everything)


def test_flashcard_packs(client, kanji, monkeypatch):
    """Paket berurutan tetap, isinya tidak tumpang tindih, dan yang pernah diingat tetap tertanda walau kemudian lupa."""
    from app.services import kanji_library_service as svc
    monkeypatch.setattr(svc, "PACK_SIZE", 3)
    register(client)

    def packs():
        return client.get(f"{API}/packs", params={"level": 5}).json()

    first = packs()
    chars = [k["character"] for p in first for k in p["kanji"]]
    assert sorted(chars) == sorted(ch for ch, e in kanji.items() if e["level"] == 5)
    assert [p["name"] for p in first] == [f"KJ-N5-{n:02d}" for n in range(1, len(first) + 1)] and all(len(p["kanji"]) == 3 for p in first[:-1])
    assert not any(k["remembered"] or k["status"] != "not_started" for p in first for k in p["kanji"])
    a, b, _ = chars[:3]
    client.post(f"{API}/kanji/{a}/review", json={"grade": "good"})
    client.post(f"{API}/kanji/{a}/review", json={"grade": "again"})
    client.post(f"{API}/kanji/{b}/review", json={"grade": "again"})
    now = {k["character"]: k for k in packs()[0]["kanji"]}
    assert [k["character"] for p in packs() for k in p["kanji"]] == chars
    assert (now[a]["remembered"], now[a]["status"]) == (True, "review")
    assert (now[b]["remembered"], now[b]["status"]) == (False, "review")

    def study(**params):
        return client.get(f"{API}/study", params={"level": 5, "limit": 50, **params})

    assert [c["character"] for c in study(pack="KJ-N5-02").json()["items"]] == chars[3:6]
    assert {c["character"] for c in study(pack="KJ-N5-01", source="due").json()["items"]} == {a, b}
    assert study(pack="KJ-N5-99").status_code == 404
    # Kartu yang waktunya diulang keluar juga saat level lain yang terbuka (docs/186)
    client.post(f"{API}/kanji/{a}/status", json={"status": "review"})
    other = client.get(f"{API}/study", params={"level": 1, "pack": "due"}).json()["items"]
    assert [c["character"] for c in other] == [a] and client.get("/api/v1/cards/stats").json()["due_kanji"] == 1


def test_translate_with_ai_label(client, kanji, mock_ai):
    register(client)
    r = client.post(f"{API}/translate", params={"char": "祭"}).json()
    assert r["filled"] == 1 and r["remaining"] == 0
    d = client.get(f"{API}/kanji/祭").json()
    assert d["meaning_id"].startswith("[MOCK]") and d["meaning_id_origin"] == "ai_generated"
    assert d["words"][0]["id"].startswith("[MOCK]") and d["words"][0]["id_origin"] == "ai_generated"
    assert d["sentences"][0]["id"].startswith("[MOCK]")
    r = client.post(f"{API}/translate", params={"level": 5}).json()
    assert r["filled"] == sum(1 for e in kanji.values() if e["level"] == 5) and r["remaining"] == 0


def test_export(client, kanji):
    register(client)
    r = client.get(f"{API}/export", params={"format": "csv", "level": 5})
    assert r.status_code == 200 and "CC BY-SA 4.0" in r.text and "N5" in r.text
    j = client.get(f"{API}/export", params={"format": "json"}).json()
    assert j["license"] == "CC BY-SA 4.0" and len(j["kanji"]) == len(kanji)


# ------------------------------------------------------------------ modul 50 kanji + asal-usul kanji (Kanji Learning)

def test_modules_ordered_easy_to_hard(client, kanji, monkeypatch):
    from app.services import kanji_library_service as svc
    monkeypatch.setattr(svc, "MODULE_SIZE", 10)
    register(client)
    out = client.get(f"{API}/modules").json()
    leveled = [e for e in kanji.values() if e["level"]]
    assert out["total"] == len(leveled) and out["module_size"] == 10
    mods = out["modules"]
    assert [m["number"] for m in mods] == list(range(1, len(mods) + 1))
    assert all(m["size"] == 10 for m in mods[:-1]) and sum(m["size"] for m in mods) == len(leveled)
    chars = "".join(m["chars"] for m in mods)
    lv = [kanji[c]["level"] for c in chars]
    assert lv == sorted(lv, reverse=True), "modul harus urut N5 -> N1"
    assert mods[0]["levels"] == [5] and mods[-1]["levels"] == [1]
    assert "Waller" in out["order_note"]

    d = client.get(f"{API}/modules/1").json()
    assert d["chars"] == mods[0]["chars"] and [c["character"] for c in d["items"]] == list(mods[0]["chars"])
    assert client.get(f"{API}/modules/{len(mods) + 1}").status_code == 404

    # status belajar ikut terhitung di ringkasan modul
    first = d["items"][0]["character"]
    client.post(f"{API}/kanji/{first}/status", json={"status": "mastered"})
    assert client.get(f"{API}/modules").json()["modules"][0]["mastered"] == 1


def test_module_quiz_uses_module_kanji(client, kanji, monkeypatch):
    from app.services import kanji_library_service as svc
    monkeypatch.setattr(svc, "MODULE_SIZE", 10)
    register(client)
    chars = set(client.get(f"{API}/modules/2").json()["chars"])
    q = client.get(f"{API}/quiz", params={"level": 5, "module": 2, "n": 10, "seed": 3}).json()
    assert q["pool"] <= 10 and q["questions"]
    assert all(x["character"] in chars for x in q["questions"])


def test_origin_real_text_or_honest_empty(client, kanji, monkeypatch):
    from app.services import kanji_origin
    data = {"meta": {"retrieved_on": "2026-12-21"}, "entries": {
        "日": {"main": {"text": "Pictogram (象形) – the sun.", "section": "Chinese", "rev": 123}, "refs": []},
        "一": {"main": {"text": "Simplified from X.", "section": "Japanese", "rev": 5},
               "variant": {"char": "壹", "text": "Phono-semantic compound.", "section": "Chinese", "rev": 6}, "refs": ["^ ref"]},
    }}
    monkeypatch.setattr(kanji_origin, "_load", lambda: data)
    register(client)
    o = client.get(f"{API}/kanji/日/origin").json()
    assert o["main"]["text"] == "Pictogram (象形) – the sun." and o["main"]["revision_id"] == 123
    assert o["main"]["url"].endswith("oldid=123") and o["license"] == "CC BY-SA 4.0" and o["variant"] is None
    v = client.get(f"{API}/kanji/一/origin").json()
    assert v["variant"]["character"] == "壹" and v["references"] == ["^ ref"]
    empty = client.get(f"{API}/kanji/祭/origin").json()
    assert empty["main"] is None and empty["variant"] is None
    assert client.post(f"{API}/kanji/祭/origin/translate", params={"lang": "id"}).status_code == 404
    assert client.post(f"{API}/kanji/日/origin/translate", params={"lang": "xx"}).status_code == 422


def test_origin_translate_mock_ai(client, kanji, monkeypatch, mock_ai):
    from app.services import kanji_origin
    data = {"meta": {}, "entries": {"日": {"main": {"text": "Pictogram – the sun.", "section": "Chinese", "rev": 1}}}}
    monkeypatch.setattr(kanji_origin, "_load", lambda: data)
    register(client)
    r = client.post(f"{API}/kanji/日/origin/translate", params={"lang": "id"})
    assert r.status_code == 200, r.text
    assert r.json()["main"] and r.json()["ai"] is True and r.json()["variant"] is None


def test_origin_data_file_is_valid():
    """File data asli: setiap entri punya teks dan nomor revisi Wiktionary (tanpa teks karangan)."""
    from app.services import kanji_origin
    kanji_origin._load.cache_clear()
    data = kanji_origin._load()
    for ch, e in data.get("entries", {}).items():
        assert len(ch) == 1
        for p in (e.get("main"), e.get("variant")):
            if p:
                assert p["text"].strip() and int(p["rev"]) > 0
