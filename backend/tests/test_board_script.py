"""Naskah yang dibacakan sama dengan tulisan smartboard (docs/217)."""
import uuid

import pytest

from app.ai import mock_enrichment
from app.ai.explainer import ExplainerScript, LangText, Scene
from app.ai.video_script import VideoScript, VideoScriptPart
from app.models import ExplainerVideo
from app.services import board_script, speech, video_maker
from app.services import explainer_service as svc
from app.services.video_board import sentences
from tests.conftest import register_admin
from tests.test_explainer_videos import ADMIN
from tests.test_explainers import _seed, mock_ai  # noqa: F401

SOURCE = {
    "heading": "～おかげで", "meaning": {"id": "berkat; karena (hasil baik)", "en": "thanks to"},
    "formation": "［普通形］＋おかげで\n［な形容詞］＋な＋おかげで\n［名詞］＋の＋おかげで",
    "facts": [{"label": "Penjelasan", "text": "Tempatnya: di antara sebab dan hasil yang baik\nRasanya: ada rasa terima kasih\nDipakai saat hasilnya baik"}],
    "examples": [{"ja": "雨のおかげで、涼しいです。", "id": "Berkat hujan, udaranya sejuk.", "en": ""}, {"ja": "薬を飲んだおかげで、元気になりました。", "id": "Berkat minum obat, saya sehat.", "en": ""},
                 {"ja": "駅が近いおかげで、便利です。", "id": "Berkat stasiunnya dekat, jadi praktis.", "en": ""}, {"ja": "静かなおかげで、よく寝ました。", "id": "Berkat sepi, saya tidur nyenyak.", "en": ""}],
    "tip": {"id": "Hasil baik memilih おかげで, hasil buruk memilih せいで.", "en": "", "ja": ""}}


def _part(kind, text, ref=None):
    return {"kind": kind, "ref": ref, "focus_option": None, "order": [], "text": text}


def test_board_rows_and_their_spoken_form_are_the_same():
    board = board_script.rows(SOURCE, "id")
    assert [r["role"] for r in board] == ["meaning", *["use"] * 3, *["form"] * 3, *["example"] * 3, "tip"]
    assert board_script.unsaid(board, " ".join(board_script.speak(r, "id") for r in board)) == []
    assert board_script.speak(board[5], "id") == "Rumusnya, な形容詞 ditambah な ditambah おかげで。"
    # Rumus yang diucapkan dengan nama jenis kata bahasa Indonesia tetap dikenali, yang dilewati tidak
    told = "Artinya berkat. Kata benda memakai の, lalu おかげで. 雨のおかげで、涼しいです。 Berkat hujan, udaranya sejuk."
    assert [r["text"] for r in board_script.unsaid(board, told) if r["role"] in ("form", "meaning")] == ["［普通形］＋おかげで", "［な形容詞］＋な＋おかげで"]


def test_short_script_is_completed_and_chatter_is_dropped_first():
    board = board_script.rows(SOURCE, "id")
    short = [_part("intro", "Dulu saya hampir menyerah belajar. Lalu guru saya menelepon setiap malam."), _part("example", "雨のおかげで、涼しいです。", 1), _part("summary", "Ayo buat kalimatmu sendiri!")]
    full = board_script.fill(short, board, "id", SOURCE["examples"])
    text = " ".join(p["text"] for p in full)
    assert board_script.unsaid(board, text) == [] and [p["ref"] for p in full if p["kind"] == "example"] == [1, 2, 3]
    assert [p["kind"] for p in full] == ["intro", "pattern", "points", *["example"] * 3, "summary"]
    chat = [{**p, "text": p["text"] + " Kalimat obrolan ini panjang sekali dan tidak ada di papan." * 3} if p["kind"] in ("points", "summary") else p for p in full]
    limit = sum(speech.seconds(p["text"], "id") for p in full)
    less = board_script.trim(chat, board, "id", limit)
    assert sum(speech.seconds(p["text"], "id") for p in less) <= limit and board_script.unsaid(board, " ".join(p["text"] for p in less)) == []


def test_only_the_rows_that_fit_are_kept_in_order():
    board = board_script.rows(SOURCE, "id")
    small = board_script.room(board, "id", 30)
    assert {"meaning", "form", "example"} <= {r["role"] for r in small} and small == [r for r in board if r in small] and len(small) < len(board)
    assert sum(speech.seconds(board_script.speak(r, "id"), "id") for r in small) <= 30 - board_script.BRIDGE


def test_video_board_has_only_what_is_said_at_the_right_second():
    lines = ["皆さん、こんにちは！", "Artinya, berkat.", "Kata benda ditambah の, lalu おかげで.", "Rasanya: ada rasa terima kasih.", "Dipakai saat hasilnya baik.", "雨のおかげで、涼しいです。"]
    got = board_script.lay(SOURCE, "id", [{"start": i * 4.0, "end": i * 4 + 4.0, "text": t} for i, t in enumerate(lines)])
    assert [(r["role"], r["text"], r["start"]) for r in got] == [
        ("meaning", "berkat; karena (hasil baik)", 4.0), ("text", "Rasanya: ada rasa terima kasih", 12.0), ("when", "Dipakai saat hasilnya baik", 16.0),
        ("form", "［名詞］＋の＋おかげで", 8.0), ("example", "雨のおかげで、涼しいです。", 20.0)]
    assert board_script.lay(SOURCE, "id", [{"start": 0.0, "end": 4.0, "text": "Halo semuanya."}]) == []  # terlalu sedikit: cara lama


@pytest.fixture
def lazy(monkeypatch, mock_ai):  # noqa: F811
    """AI yang selalu menulis naskah terlalu singkat, seperti naskah lama."""
    asked = []

    def video(text):
        asked.append(text)
        return VideoScript(parts=[VideoScriptPart(kind="intro", text="Bayangkan kamu ingin pergi ke Jepang."), VideoScriptPart(kind="summary", text="Ayo buat kalimatmu sendiri!")])

    def voice(text):
        asked.append(text)
        say = LangText(id="Perhatikan papan.", ja="見てください。", en="Look.")
        return ExplainerScript(scenes=[Scene(kind="intro", say=say), Scene(kind="pattern", say=say), Scene(kind="summary", say=say)])
    monkeypatch.setattr(mock_enrichment, "mock_video_script", video)
    monkeypatch.setattr(mock_enrichment, "mock_explainer", voice)
    return asked


def test_lazy_ai_cannot_shorten_the_video_script(client, db, lazy):
    gid, _ = _seed(db)
    register_admin(client)
    x = client.post(f"{ADMIN}/draft", json={"key": f"grammar:{gid}", "lang": "id"}).json()
    x = client.post(f"{ADMIN}/{x['id']}/write", json={"replace": True}).json()
    row = db.get(ExplainerVideo, uuid.UUID(x["id"]))
    board = board_script.rows(row.source, "id")
    assert board and len(lazy) == 2 and "<board>" in lazy[0] and "belum mengucapkan" in lazy[1]
    text = " ".join(p["text"] for p in x["script"])
    assert x["maker"]["unsaid"] == [r["text"] for r in board_script.unsaid(board, text)] == []
    assert sum(speech.seconds(p["text"], "id") for p in x["script"]) <= video_maker.LIMIT
    # Baris yang dihapus admin dari naskah langsung disebut
    parts = [p for p in x["script"] if p["kind"] != "example"]
    x = client.put(f"{ADMIN}/{x['id']}/script", json={"parts": parts}).json()
    assert row.source["examples"][0]["ja"] in x["maker"]["unsaid"]


def test_lazy_ai_is_reported_in_the_voice_board(client, db, lazy):
    gid, _ = _seed(db)
    register_admin(client)
    x = client.post("/api/v1/admin/explainers", json={"key": f"grammar:{gid}", "modes": ["quick"]}).json()[0]
    x = client.get(f"/api/v1/admin/explainers/{x['id']}").json()
    assert x["status"] == "review" and len(lazy) == 2 and "<board>" in lazy[0]
    shown = [s for s in x["scenes"] if s["kind"] == "example"]
    assert len(shown) == min(3, len(x["source"]["examples"])) and all(s["say"]["ja"].startswith(x["source"]["examples"][s["ref"] - 1]["ja"][:5]) for s in shown)
    assert any(i["message"].startswith("Tertulis di papan tetapi belum diucapkan") for i in x["issues"])
    assert sentences(shown[0]["say"]["id"])[0] == x["source"]["examples"][0]["ja"] and svc.unsaid(x["source"], x["scenes"])
