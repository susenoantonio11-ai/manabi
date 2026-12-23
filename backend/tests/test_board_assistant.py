"""AI assistant for smartboard (docs/89): AI menulis papan dari ucapan video, tanpa berkas materi."""
import uuid
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.ai.board_assistant import BoardLine, BoardSheet
from app.models import ExplainerVideo
from app.services import ai_service, board_assistant
from tests.conftest import register_admin
from tests.test_explainer_videos import ADMIN, SEGMENTS, STUDENT, _process, _upload, worker  # noqa: F401
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import _browser_upload, s3, s3_server  # noqa: F401


def L(role, text, sentence):
    return BoardLine(role=role, text=text, sentence=sentence)


SPEECH = [{"start": i * 5.0, "end": i * 5 + 4.0, "text": t} for i, t in enumerate([
    "Pola ini digunakan untuk meminta izin.", "触る menjadi 触って.", "ここで写真を取ってもいいですか。", "Artinya, bolehkah saya mengambil foto di sini?"])]
EXAMPLE = "ここで写真を撮ってもいいですか。"


def test_lines_follow_the_speech_and_unheard_examples_are_never_written():
    rows, skipped = board_assistant.lay([
        L("meaning", "Bolehkah saya ...?", 0), L("text", "**Meminta izin** dengan sopan", 1), L("form", "動詞て形 ＋ もいいですか", 0),
        L("change", "触る→触って", 0), L("change", "食べる→食べて", 2), L("example", EXAMPLE, 3), L("example", EXAMPLE, 3),
        L("example", "窓を開けてもいいですか。", 3), L("example", "Contoh tanpa bahasa Jepang", 4), L("points", "Sopan", 99), L("points", " ", 1)], SPEECH)
    assert [(r["role"], r["text"], r["start"], r["ai"]) for r in rows] == [
        ("meaning", "Bolehkah saya ...?", 0.0, "added"), ("text", "Meminta izin dengan sopan", 0.0, "said"), ("form", "動詞て形 ＋ もいいですか", 0.0, "added"),
        ("change", "触る→触って", 5.0, "said"), ("change", "食べる→食べて", 5.0, "added"), ("example", EXAMPLE, 10.0, "said"), ("points", "Sopan", 10.0, "added")]
    assert skipped == ["窓を開けてもいいですか。", "Contoh tanpa bahasa Jepang"] and all(r["note"] for r in rows) and [r["n"] for r in rows] == list(range(7))


@pytest.fixture
def ai(monkeypatch, mock_ai):  # noqa: F811
    """AI tiruan. calls mencatat tujuan panggilan, fail membuatnya gagal, during dijalankan saat AI bekerja."""
    box = SimpleNamespace(calls=[], contents=[], fail=None, during=None)

    def call(_db, _user, **kw):
        box.calls.append(kw["purpose"])
        if kw["purpose"] != "board_assistant":
            return kw["schema"](), None
        box.contents.append(kw["content"])
        if box.during:
            box.during()
        if box.fail:
            raise HTTPException(503, {"code": "ai_disabled", "message": box.fail})
        n = next(int(r.split(".")[0]) for r in kw["content"].splitlines() if "努力の結果" in r)
        return BoardSheet(lines=[L("meaning", "Tidak lain adalah", 0), L("example", "彼が成功したのは、努力の結果にほかならない。", n), L("example", "これは動画にない例文です。", n)]), None
    monkeypatch.setattr(ai_service, "_call", call)
    return box


def _get(client, vid):
    return client.get(f"{ADMIN}/{vid}").json()


def _board(captions):
    return [(c["role"], c["text"]) for c in captions if c.get("role")]


WRITTEN = [("meaning", "Tidak lain adalah"), ("example", "彼が成功したのは、努力の結果にほかならない。")]


def _new(client, db, worker, assistant=True):  # noqa: F811
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    vid = _upload(client, key, assistant=assistant).json()["id"]
    return key, vid


def test_video_only_upload_gets_a_board_written_by_ai(client, db, s3, worker, ai):  # noqa: F811
    key, vid = _new(client, db, worker)
    x = _get(client, vid)
    assert x["assistant"]["status"] == "wait" and not ai.calls  # menunggu ucapannya terbaca
    assert _process(client, worker[0]).status_code == 200
    x = _get(client, vid)
    a = x["assistant"]
    assert (a["status"], a["lines"], a["added"], a["skipped"], a["proposal"], a["undo"]) == ("ready", 2, ["Tidak lain adalah"], ["これは動画にない例文です。"], None, True)
    assert sorted(_board(x["captions"])) == sorted(WRITTEN) and "board_points" not in ai.calls and ai.calls.count("board_assistant") == 1
    # Salam dan penutup tidak ditawarkan, ucapan video tetap utuh, dan kecocokannya tidak berubah
    assert "こんにちは" not in ai.contents[0] and "授業はここまで" not in ai.contents[0]
    assert [c["text"] for c in x["captions"] if not c.get("note")] == [s["text"] for s in SEGMENTS]
    assert x["status"] == "review" and not [i for i in x["issues"] if i["level"] == "error"] and any("ditulis AI" in i["message"] for i in x["issues"])
    client.get(ADMIN)
    assert _board(_get(client, vid)["captions"]) == _board(x["captions"])

    # Diedit admin lalu disetujui: tanda AI ikut tersimpan
    caps = [{k: c.get(k) for k in ("start", "end", "text", "role", "n", "ai")} | {"note": bool(c.get("note"))} for c in x["captions"]]
    next(c for c in caps if c["role"] == "meaning")["text"] = "Tidak lain karena"
    r = client.patch(f"{ADMIN}/{vid}", json={"scenes": x["scenes"], "captions": caps, "publish": True})
    assert r.status_code == 200 and r.json()["status"] == "approved", r.text
    assert ("meaning", "Tidak lain karena") in _board(client.get(STUDENT, params={"key": key}).json()[0]["captions"])

    # Video tayang: hanya usulan, siswa tidak melihat perubahan sebelum admin menyimpan
    assert client.post(f"{ADMIN}/{vid}/assistant", json={"request": "Lebih ringkas"}).status_code == 202
    y = _get(client, vid)
    assert "<request>Lebih ringkas</request>" in ai.contents[-1] and y["status"] == "approved"
    assert ("meaning", "Tidak lain karena") in _board(y["captions"]) and ("meaning", "Tidak lain adalah") in _board(y["assistant"]["proposal"]["captions"])
    y = client.delete(f"{ADMIN}/{vid}/assistant").json()
    assert y["assistant"]["proposal"] is None and client.delete(f"{ADMIN}/{vid}/assistant").status_code == 409


def test_existing_video_can_be_written_and_undone(client, db, s3, worker, ai):  # noqa: F811
    _, vid = _new(client, db, worker, assistant=False)
    assert _process(client, worker[0]).status_code == 200
    old = _get(client, vid)
    assert old["assistant"] is None and "board_assistant" not in ai.calls  # cara lama tidak berubah
    assert client.post(f"{ADMIN}/{vid}/assistant", json={}).status_code == 202
    assert sorted(_board(_get(client, vid)["captions"])) == sorted(WRITTEN)
    x = client.delete(f"{ADMIN}/{vid}/assistant").json()
    assert x["captions"] == old["captions"] and x["assistant"] is None


def test_failure_keeps_the_old_board_and_says_why(client, db, s3, worker, ai):  # noqa: F811
    ai.fail = "AI belum diaktifkan"
    _, vid = _new(client, db, worker)
    assert _process(client, worker[0]).status_code == 200
    x = _get(client, vid)
    assert x["assistant"]["status"] == "failed" and x["assistant"]["error"] == "AI belum diaktifkan" and _board(x["captions"])
    ai.fail = None
    client.post(f"{ADMIN}/{vid}/assistant", json={})
    assert _get(client, vid)["assistant"]["status"] == "ready"


def test_edits_made_while_ai_writes_are_kept(client, db, s3, worker, ai):  # noqa: F811
    _, vid = _new(client, db, worker, assistant=False)
    assert _process(client, worker[0]).status_code == 200

    def edit():
        x = db.get(ExplainerVideo, uuid.UUID(vid))
        x.captions = [{**c, "text": c["text"] + "（編集）"} if i == 0 else c for i, c in enumerate(x.captions)]
        db.commit()
    ai.during = edit
    client.post(f"{ADMIN}/{vid}/assistant", json={})
    x = _get(client, vid)
    assert x["captions"][0]["text"].endswith("（編集）") and not any(c.get("ai") for c in x["captions"])
    assert sorted(_board(x["assistant"]["proposal"]["captions"])) == sorted(WRITTEN)
