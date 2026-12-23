"""Berkas materi untuk papan video HeyGen (docs/75): membaca berbagai format, mencocokkan dengan ucapan, dan alur unggahnya."""
import io
import uuid

import docx
import pytest
from PIL import Image, ImageDraw

from app.ai.board_notes import BoardNotes, NotePair
from app.models import ExplainerVideo
from app.services import board_material, board_sync, material_reader, video_board
from app.services.document_reader import DocumentReadError
from tests.conftest import register_admin
from tests.test_explainer_videos import ADMIN, INTERNAL, W, _process, _upload, worker  # noqa: F401
from tests.test_explainers import _seed, mock_ai  # noqa: F401
from tests.test_s3_storage import _browser_upload, _keys, s3, s3_server  # noqa: F401

LINES = ["～たい", "Arti: ingin melakukan sesuatu", "Rumus: Vます形 + たい", "Contoh Kalimat", "1. 日本へ行きたいです。", "Saya ingin pergi ke Jepang.", "2. 窓を開けたいです。",
         "Pola ini tidak dipakai untuk keinginan orang lain."]
SPEECH = [(0, 3, "皆さん、こんにちは!マナビ先生です!"), (3, 6, "今日も一緒に日本語を勉強していきましょう。"), (6.5, 10, "Hari ini kita belajar pola tai."),
          (11, 15, "Rumusnya kata kerja bentuk masu ditambah tai."), (16, 18, "Contoh pertama."), (18, 21, "二本へ行きたいです。"), (21, 24, "Artinya, saya ingin pergi ke jepang."),
          (25, 28, "ドアを開けたいです。"), (29, 33, "Jangan pakai pola ini kalau yang ingin itu teman kita."), (34, 37, "今日は最後までよく頑張りましたね!"), (37, 40, "また次の授業で会いましょう!")]
HEARD = [{"start": float(a), "end": float(b), "text": t} for a, b, t in SPEECH]


def _docx(lines=LINES) -> bytes:
    d, buf = docx.Document(), io.BytesIO()
    for t in lines:
        d.add_paragraph(t)
    d.save(buf)
    return buf.getvalue()


def _png() -> bytes:
    img, buf = Image.new("RGB", (900, 500), "white"), io.BytesIO()
    ImageDraw.Draw(img).text((40, 40), "materi", fill="black")
    img.save(buf, "PNG")
    return buf.getvalue()


def _states(report):
    return {r["text"]: r["state"] for r in report}


def test_reads_common_formats():
    want = "日本へ行きたいです。"
    assert want in material_reader.read(_docx(), "a.docx").pages[0]["text"]
    assert want in material_reader.read(_docx(), "salah-nama.pdf").pages[0]["text"]  # jenis dilihat dari isi
    assert want in material_reader.read(f"<html><style>x</style><p>{want}</p>".encode(), "a.html").pages[0]["text"]
    assert material_reader.read(f"{want};Saya ingin pergi".encode(), "a.csv").pages[0]["text"] == f"{want}\nSaya ingin pergi"
    assert material_reader.read(b"1\n00:00:01,000 --> 00:00:02,000\nHalo semuanya\n", "a.srt").pages[0]["text"].strip() == "Halo semuanya"
    assert material_reader.read("Bolehkah saya duduk".encode("utf-16"), "a.txt").pages[0]["text"] == "Bolehkah saya duduk"
    pic = material_reader.read(_png(), "foto.png")
    assert pic.scans == [1] and pic.pdf.startswith(b"%PDF-") and pic.pages == [{"page": 1, "text": ""}]


def test_word_furigana_is_not_text():
    from docx.oxml import parse_xml
    d, buf = docx.Document(), io.BytesIO()
    d.element.body.insert(0, parse_xml('<w:p xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:r><w:ruby><w:rt><w:r><w:t>まど</w:t></w:r></w:rt>'
                                       '<w:rubyBase><w:r><w:t>窓</w:t></w:r></w:rubyBase></w:ruby></w:r><w:r><w:t>を開けたいです。</w:t></w:r></w:p>'))
    d.save(buf)
    assert "窓を開けたいです。" in material_reader.read(buf.getvalue(), "a.docx").pages[0]["text"] and "まど" not in material_reader.read(buf.getvalue(), "a.docx").pages[0]["text"]


@pytest.mark.parametrize(("data", "word"), [(b"\x00\x00\x00\x20ftypisom" + b"\x00" * 50, "audio atau video"), (bytes(range(256)) * 9, "PDF"), (b"   ", "kosong"), (b"%PDF-1.4 rusak", "PDF rusak")])
def test_unreadable_file_says_why(data, word):
    with pytest.raises(DocumentReadError, match=word):
        material_reader.read(data, "a.bin")


def test_wrapped_lines_become_one_sentence():
    rows = [("Pola ini dipakai untuk meminta", 1.0), ("izin dengan sopan.", 0.5), ("ここに座っても", 1.0), ("いいですか。", 0.4), ("• Contoh", 0.3)]
    assert material_reader.join_wrapped(rows) == ["Pola ini dipakai untuk meminta izin dengan sopan.", "ここに座ってもいいですか。", "• Contoh"]


def test_material_corrects_speech_but_never_replaces_another_word():
    items = board_sync.pieces([{"page": 1, "text": "\n".join(LINES)}])
    captions, report = board_sync.align(items, HEARD)
    said = [c["text"] for c in captions]
    assert "日本へ行きたいです。" in said and "Artinya, saya ingin pergi ke Jepang." in said
    # 窓 dan ドア berbeda arti walau bunyinya mirip: papan tetap menulis yang diucapkan
    assert "ドアを開けたいです。" in said and "窓を開けたいです。" not in said
    s = _states(report)
    assert s["日本へ行きたいです。"] == "fixed" and s["窓を開けたいです。"] == "close" and s["Rumus: Vます形 + たい"] == "missing"
    # Semua ucapan tetap ada di papan
    scenes = video_board.from_cues({"examples": [], "similar": [], "questions": []}, captions, "id")
    assert all(m["score"] is None or m["score"] >= 90 for m in video_board.compare(scenes, captions, HEARD, "id"))
    report, notes = board_sync.place_notes(report, HEARD, board_sync.by_label(report, HEARD))
    assert ("Rumus: Vます形 + たい", 11.0) in [(n["text"], n["start"]) for n in notes]


def test_pattern_name_does_not_break_examples():
    captions, _ = board_sync.align(board_sync.pieces([{"page": 1, "text": "行きたいです"}]), HEARD)
    assert [c["text"] for c in captions] == [h["text"] for h in HEARD]


def _attach(client, vid, data, name):
    form = client.post("/api/v1/uploads/presign", json={"scope": "board", "filename": name, "size_bytes": len(data)}).json()
    assert _browser_upload(form, name, data).status_code < 300
    return client.post(f"{ADMIN}/{vid}/board-material", json={"pathname": form["key"], "filename": name})


def _point(monkeypatch, line, sentence):
    """AI menunjuk satu kalimat ucapan untuk satu baris materi."""
    from app.services import ai_service
    real = ai_service._call

    def call(db, user, **kw):
        if kw["purpose"] != "board_notes":
            return real(db, user, **kw)
        n = next(int(r.split(".")[0]) for r in kw["content"].splitlines() if line in r)
        m = next(int(r.split(".")[0]) for r in kw["content"].splitlines() if sentence in r)
        return BoardNotes(pairs=[NotePair(line=n, sentence=m), NotePair(line=999, sentence=1)]), None
    monkeypatch.setattr(ai_service, "_call", call)


def test_board_follows_the_uploaded_material(client, db, s3, worker, mock_ai, monkeypatch):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    _point(monkeypatch, "keinginan orang lain", "teman kita")
    x = _upload(client, f"grammar:{gid}", "id").json()
    assert x["board"] is None
    r = _attach(client, x["id"], _docx(), "materi.docx")
    assert r.status_code == 202, r.text
    assert client.get(f"{ADMIN}/{x['id']}").json()["board"]["status"] == "ready"
    assert _process(client, worker[0], HEARD).status_code == 200
    x = client.get(f"{ADMIN}/{x['id']}").json()
    text = [c["text"] for c in x["captions"]]
    assert "日本へ行きたいです。" in text and "二本へ行きたいです。" not in text
    notes = [c for c in x["captions"] if c.get("note")]
    assert {n["text"] for n in notes} >= {"Rumus: Vます形 + たい", "Pola ini tidak dipakai untuk keinginan orang lain."}
    assert next(c for c in x["captions"] if c["text"] == "日本へ行きたいです。")["big"]
    assert x["board"]["ai"] == "done" and all(m["score"] is None or m["score"] >= 90 for m in x["match"])
    assert not [i for i in x["issues"] if i["level"] == "error"]

    # Video tayang tidak berubah sendiri: papan baru menunggu disimpan
    assert client.post(f"{ADMIN}/{x['id']}/approve").json()["status"] == "approved"
    y = _attach(client, x["id"], _docx([*LINES, "今日の授業は楽しかったです。"]), "baru.docx")
    y = client.get(f"{ADMIN}/{x['id']}").json()
    assert y["status"] == "approved" and y["captions"] == x["captions"] and y["board"]["proposal"]["captions"]
    p = y["board"]["proposal"]
    z = client.patch(f"{ADMIN}/{x['id']}", json={"scenes": p["scenes"], "captions": [{k: c.get(k, False) for k in ("start", "end", "text", "note")} for c in p["captions"]]}).json()
    assert z["status"] == "approved" and z["board"]["proposal"] is None and any(c.get("note") for c in z["captions"])
    # Berkas lama terhapus, dan semuanya terhapus bersama videonya
    assert len([k for k in _keys(s3) if k.startswith("board/")]) == 1
    assert client.delete(f"{ADMIN}/{x['id']}").status_code == 204
    assert not [k for k in _keys(s3) if k.startswith(("board/", "explainer-videos/"))]


def test_scanned_material_is_read_by_worker(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}", "id").json()["id"]
    _process(client, worker[0], HEARD)
    before = client.get(f"{ADMIN}/{vid}").json()["captions"]
    assert _attach(client, vid, _png(), "foto.png").status_code == 202
    job = worker[-1]
    assert job["kind"] == "board" and job["job_id"] == vid
    url = f"{INTERNAL}/board/{vid}"
    assert client.post(f"{url}/start", json={"run": job["run"]}).status_code == 401
    info = client.post(f"{url}/start", json={"run": job["run"]}, headers=W).json()
    assert info["pages"] == [{"index": 0, "page": 1}] and info["mime_type"] == "application/pdf"
    assert client.get(f"{ADMIN}/{vid}").json()["board"]["status"] == "reading"
    assert client.post(f"{url}/page", json={"run": job["run"] - 1, "index": 0, "text": "x"}, headers=W).status_code == 409
    assert client.post(f"{url}/page", json={"run": job["run"], "index": 0, "text": "\n".join(LINES), "engine": "ppocr"}, headers=W).status_code == 200
    x = client.get(f"{ADMIN}/{vid}").json()
    assert x["board"]["status"] == "ready" and "日本へ行きたいです。" in [c["text"] for c in x["captions"]]
    assert x["board"]["ai"] == "off"  # AI belum aktif: tetap jalan, baris yang belum cocok dilaporkan
    assert any(r["state"] == "missing" for r in x["board"]["lines"])
    x = client.delete(f"{ADMIN}/{vid}/board-material").json()
    assert x["board"] is None and x["captions"] == before


def test_unreadable_material_does_not_stop_the_video(client, db, s3, worker):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}", "id").json()["id"]
    _attach(client, vid, b"\x00\x00\x00\x20ftypisom" + b"\x00" * 900, "suara.mp4")
    b = client.get(f"{ADMIN}/{vid}").json()["board"]
    assert b["status"] == "failed" and "audio atau video" in b["error"]
    assert _process(client, worker[0], HEARD).status_code == 200
    assert client.get(f"{ADMIN}/{vid}").json()["status"] == "review"
    assert client.post(f"{ADMIN}/{vid}/board-material/sync").status_code == 409


def test_interrupted_reading_continues(client, db, s3, worker, monkeypatch):  # noqa: F811
    from datetime import UTC, datetime
    gid, _ = _seed(db)
    register_admin(client)
    vid = _upload(client, f"grammar:{gid}", "id").json()["id"]
    monkeypatch.setattr(board_material, "read_later", lambda vid: None)
    _attach(client, vid, _docx(), "materi.docx")
    monkeypatch.undo()
    db.expire_all()
    x = db.get(ExplainerVideo, uuid.UUID(vid))
    assert x.board_material["status"] == "reading"
    x.board_material = {**x.board_material, "seen_at": datetime(2026, 1, 1, tzinfo=UTC).isoformat()}
    db.commit()
    assert client.get(f"{ADMIN}/{vid}").json()["board"]["status"] == "ready"
