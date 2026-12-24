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


def test_board_keeps_only_the_key_points_and_turns_the_last_example_into_a_quiz():
    speech = [{"start": i * 5.0, "end": i * 5 + 4.0, "text": t} for i, t in enumerate(["ここで写真を撮ってもいいですか。", "窓を開けてもいいですか。", "Itu saja."])]
    rows, _ = board_assistant.lay([L("text", "Meminta izin", 0), L("text", "Baris kedua", 0), L("when", "Saat bertamu", 0), L("example", EXAMPLE, 1), L("example", "窓を開けてもいいですか。", 2)], speech)
    assert [r["role"] for r in rows] == ["text", "when", "example", "example"]
    rows = board_assistant._quiz(rows, "～てもいいですか")
    assert [(r["role"], r["text"], r["start"]) for r in rows][2:] == [("example", EXAMPLE, 0.0), ("quiz", "窓を開け＿＿＿＿。", 5.0), ("key", "てもいいですか", 9.0)]
    assert board_assistant._quiz(rows[:3], "～てもいいですか") == rows[:3]  # satu contoh tetap menjadi contoh
    source = {"formation": "動詞て形 ＋ もいいですか / 名詞 ＋ でもいいですか；い形容詞 ＋ くてもいいですか"}
    full = board_assistant._formula(rows[:3], source)
    assert [(r["role"], r["n"]) for r in full] == [("text", 0), ("when", 1), ("form", 2), ("form", 3), ("example", 4)] and full[2]["ai"] == "added"
    assert board_assistant._formula(full, source) == full and board_assistant._formula(rows, {**source, "ai_written": True}) == rows
    kind = lambda name: board_assistant._sketch(name, "～てもいいですか", rows)[0]["art"]["kind"]  # noqa: E731
    assert (kind("Camera"), kind("naga")) == ("camera", "ask")


def test_old_videos_get_the_same_format_without_replacing_edited_boards(client, db, s3, worker, ai):  # noqa: F811
    _, vid = _new(client, db, worker, assistant=False)
    assert _process(client, worker[0]).status_code == 200

    def old(status, points, **look):
        x = db.get(ExplainerVideo, uuid.UUID(vid))
        db.refresh(x)
        x.status, x.points, x.board_ai = status, points, None
        x.source = {k: v for k, v in x.source.items() if k != "board_format"}
        x.captions = [{**c, **look} if i == 1 else c for i, c in enumerate(x.captions)]
        db.commit()
    # Belum tayang dan belum disentuh: langsung memakai format baru, satu kali saja
    client.get(ADMIN)
    x = _get(client, vid)
    assert sorted(_board(x["captions"])) == sorted(WRITTEN) and x["assistant"]["proposal"] is None and x["source"]["board_layout"] == 2
    client.get(ADMIN)
    assert ai.calls.count("board_assistant") == 1
    client.delete(f"{ADMIN}/{vid}/assistant")  # dibatalkan admin, jadi tidak ditulis lagi
    before = _board(_get(client, vid)["captions"])
    client.get(ADMIN)
    assert _board(_get(client, vid)["captions"]) == before != sorted(WRITTEN)

    for status, points in (("review", "admin"), ("approved", "done")):  # disimpan admin atau tayang: hanya usulan
        old(status, points)
        client.get(ADMIN)
        x = _get(client, vid)
        assert _board(x["captions"]) == before and sorted(_board(x["assistant"]["proposal"]["captions"])) == sorted(WRITTEN)

    # Disusun admin di papan: dilewati, dan susunan lamanya tetap
    old("approved", "admin", role="text", look={"x": 40.0, "y": 40.0, "size": 1, "color": None, "marks": []})
    n = ai.calls.count("board_assistant")
    client.get(ADMIN)
    x = _get(client, vid)
    assert ai.calls.count("board_assistant") == n and x["assistant"] is None and x["source"]["board_layout"] == 1

    # AI mati: papan lama tetap, dan tidak dicoba terus-menerus
    old("review", "done", role=None, look=None)
    ai.fail = "AI belum diaktifkan"
    client.get(ADMIN)
    client.get(ADMIN)
    assert ai.calls.count("board_assistant") == n + 1 and _get(client, vid)["assistant"]["status"] == "failed"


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
    return [(c["role"], c["text"]) for c in captions if c.get("role") and c["role"] != "art"]


WRITTEN = [("form", "Vます形 + たい"), ("meaning", "Tidak lain adalah"), ("example", "彼が成功したのは、努力の結果にほかならない。")]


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
    assert (a["status"], a["lines"], a["added"], a["skipped"], a["proposal"], a["undo"]) == ("ready", 3, ["Tidak lain adalah", "Vます形 + たい"], ["これは動画にない例文です。"], None, True)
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
        x.points = "admin"
        db.commit()
    ai.during = edit
    client.post(f"{ADMIN}/{vid}/assistant", json={})
    x = _get(client, vid)
    assert x["captions"][0]["text"].endswith("（編集）") and not any(c.get("ai") for c in x["captions"])
    assert sorted(_board(x["assistant"]["proposal"]["captions"])) == sorted(WRITTEN)


def test_corrected_speech_while_ai_writes_does_not_block_approval(client, db, s3, worker, ai):  # noqa: F811
    """Teks ucapan yang dibetulkan sistem selagi AI menulis bukan suntingan admin: papannya langsung terpasang (laporan user 24 Des 2026)."""
    _, vid = _new(client, db, worker, assistant=False)
    assert _process(client, worker[0]).status_code == 200

    def corrected():
        x = db.get(ExplainerVideo, uuid.UUID(vid))
        x.captions, x.points = [{**c, "text": c["text"] + " "} if i == 0 else c for i, c in enumerate(x.captions)], "done"
        db.commit()
    ai.during = corrected
    client.post(f"{ADMIN}/{vid}/assistant", json={})
    x = _get(client, vid)
    assert x["assistant"]["proposal"] is None and sorted(_board(x["captions"])) == sorted(WRITTEN)

    # Usulan lama yang terlanjur menggantung dipasang sendiri begitu daftar video dibuka
    v = db.get(ExplainerVideo, uuid.UUID(vid))
    v.board_ai = {**v.board_ai, "proposal": {"scenes": v.scenes, "captions": v.captions}}
    v.captions = [c for c in v.captions if not c.get("note")]
    db.commit()
    assert client.get(ADMIN).status_code == 200
    x = _get(client, vid)
    assert x["assistant"]["proposal"] is None and sorted(_board(x["captions"])) == sorted(WRITTEN)
