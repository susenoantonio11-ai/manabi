"""Papan hanya memuat poin penting, juga untuk video tanpa berkas materi (docs/79)."""
from sqlalchemy import update

from app.ai.board_points import BoardPoint, BoardPoints
from app.models import ExplainerVideo
from app.services import ai_service, board_points, video_board
from tests.conftest import register_admin
from tests.test_explainer_videos import ADMIN, SEGMENTS, SOURCE, STUDENT, _process, _upload, worker  # noqa: F401
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import s3, s3_server  # noqa: F401

MIXED = ["皆さん、こんにちは。マナビ先生です。", "Hari ini kita akan belajar pola ～てもいいですか.", "Apakah teman-teman pernah mendengar pola ini?",
         "Pola ini digunakan untuk meminta izin melakukan sesuatu.", "Rumusnya kata kerja bentuk te ditambah もいいですか.", "Sekarang kita lihat contohnya.",
         "ここで写真を撮ってもいいですか。", "Artinya, bolehkah saya mengambil foto di sini?", "Coba ulangi bersama saya.", "ここで写真を撮ってもいいですか。",
         "Poin penting.", "Pola ini sopan dan bisa dipakai kepada guru atau atasan.", "今日の授業はここまでです。", "最後までよく頑張りました。"]


def _picked(captions):
    return [(c["role"], c["text"]) for c in captions if c.get("role")]


def test_only_key_sentences_are_written_without_ai():
    source = {"heading": "～てもいいですか", "examples": [], "similar": [], "questions": []}
    scenes, captions, _ = video_board.build(source, [{"start": i * 5.0, "end": i * 5 + 4.0, "text": t} for i, t in enumerate(MIXED)], [], "id")
    out = board_points.pick(captions, scenes, source)
    assert [c["text"] for c in out] == MIXED  # ucapannya tetap utuh, hanya dipilih
    assert _picked(out) == [("text", MIXED[3]), ("form", MIXED[4]), ("example", MIXED[6]), ("points", MIXED[11])]
    source = {**SOURCE, "heading": "～にほかならない"}
    scenes, captions, _ = video_board.build(source, SEGMENTS, [], "ja")
    assert _picked(board_points.pick(captions, scenes, source)) == [
        ("example", "彼が成功したのは、努力の結果にほかならない。"), ("example", "親が子供を叱るのは、愛情があるからに他ならない。"), ("points", "この文型は、本質や本当の原因を強調します。")]


def test_every_video_shows_only_points(client, db, s3, worker, mock_ai, monkeypatch):  # noqa: F811
    calls = []

    def call(_db, _user, **kw):
        if kw["purpose"] == "board_assistant":  # format yang sama untuk video lama, diuji di test_board_assistant
            return kw["schema"](), None
        calls.append(kw["purpose"])
        rows = kw["content"].splitlines()
        n = next(int(r.split(".")[0]) for r in rows if "接続は二つ" in r)
        assert not any("授業はここまで" in r for r in rows)  # penutup tidak ditawarkan
        return BoardPoints(points=[BoardPoint(sentence=n, place="form"), BoardPoint(sentence=999, place="text")]), None
    monkeypatch.setattr(ai_service, "_call", call)
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    vid = _upload(client, key).json()["id"]
    assert _process(client, worker[0]).status_code == 200
    x = client.get(f"{ADMIN}/{vid}").json()
    assert _picked(x["captions"]) == [("form", "接続は二つあります。")] and calls == ["board_points"]
    assert client.post(f"{ADMIN}/{vid}/approve").status_code == 200

    # Video lama yang sudah tayang: siswa langsung melihat papan ringkas, teks dan statusnya tidak berubah
    plain = [{k: v for k, v in c.items() if k not in ("role", "n")} for c in x["captions"]]
    db.execute(update(ExplainerVideo).values(points=None, captions=plain))
    db.commit()
    seen = client.get(STUDENT, params={"key": key}).json()[0]["captions"]
    assert [c["text"] for c in seen] == [c["text"] for c in plain] and _picked(seen) and len(_picked(seen)) < len(seen) / 2
    client.get(ADMIN)  # membuka Add Material memilih ulang dengan AI
    x = client.get(f"{ADMIN}/{vid}").json()
    assert x["status"] == "approved" and _picked(x["captions"]) == [("form", "接続は二つあります。")] and len(calls) == 2
    client.get(ADMIN)
    assert len(calls) == 2  # tidak diulang terus

    # Pilihan admin tidak pernah ditimpa, termasuk bila semuanya dikosongkan
    caps = [{k: c[k] for k in ("start", "end", "text")} for c in x["captions"]]
    assert client.patch(f"{ADMIN}/{vid}", json={"scenes": x["scenes"], "captions": caps}).status_code == 200
    client.get(ADMIN)
    assert not _picked(client.get(f"{ADMIN}/{vid}").json()["captions"]) and not _picked(client.get(STUDENT, params={"key": key}).json()[0]["captions"]) and len(calls) == 2
