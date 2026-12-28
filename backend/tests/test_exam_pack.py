"""Paket simulasi dari ZIP (docs/193): diperiksa, terbit sebagai satu paket di daftar Simulasi JFT, dan dikerjakan utuh. Isi di sini karangan."""
import io
import json
import zipfile

from app.models import MediaAsset, MediaFolder, Question
from tests.conftest import register, register_admin
from tests.test_s3_storage import MP3

ADMIN, P = "/api/v1/admin/exam-packs", "/api/v1/practice"
PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")
PARTS = [("vocabulary", "word_meaning", 4), ("vocabulary", "word_usage", 4), ("kanji", "jft_kanji_reading", 4), ("kanji", "kanji_usage", 3),
         ("grammar", "grammar", 8), ("grammar", "expression", 7), ("listening", "conversation", 5), ("listening", "shops_public", 5),
         ("listening", "announcement", 5), ("reading", "content", 8), ("reading", "information_search", 7)]


def _questions():
    out, at = [], 0
    for cat, kind, n in PARTS:
        for i in range(n):
            q = {"category": cat, "kind": kind, "prompt": "Pilih jawaban yang tepat.", "stem": f"これは {kind} {i} です。", "options": ["あ", "い", "う"], "answer": 2,
                 "why": "Karena い."}
            if kind == "word_meaning":
                q["image"] = "img/a.png"
            if cat == "listening":
                q["clip"] = [at, at + 400]
                at += 500
            out.append(q)
    return out


def _zip(name="JFT.Simulasi.0001", **change):
    pack = {"name": name, "exam": "jft", "audio": "audio/semua.mp3", "audio_title": "JFT-choukai-Simulasi.0001", "seconds": 8, "questions": _questions()} | change
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("pack.json", json.dumps({"format": "manabi-exam-pack/1", "packs": [pack]}, ensure_ascii=False))
        z.writestr(f"{name}/img/a.png", PNG)
        z.writestr(f"{name}/audio/semua.mp3", MP3)
    return buf.getvalue()


def _send(client, data):
    return client.post(f"{ADMIN}/upload", files={"file": ("paket.zip", data, "application/zip")})


def test_pack_becomes_one_listed_package_and_is_taken_whole(client, db):
    register_admin(client)
    r = _send(client, _zip())
    assert r.status_code == 201, r.text
    assert [(x["name"], x["questions"], x["added"]) for x in r.json()] == [("JFT.Simulasi.0001", 60, True)]
    # Audio paket satu berkas di satu folder, soal mendengar menunjuk potongannya
    sound = db.query(MediaAsset).filter_by(title="JFT-choukai-Simulasi.0001").one()
    assert db.get(MediaFolder, sound.folder_id).name == "JFT-choukai-Simulasi" and sound.filename == "JFT-choukai-Simulasi.0001.mp3"
    heard = db.query(Question).filter(Question.audio_asset_id == sound.id).all()
    assert len(heard) == 15 and all(q.audio_end_ms > q.audio_start_ms for q in heard)
    # Audionya mendapat baris materi sendiri saat Media Library disusun, paketnya tetap satu
    from app.services import learning_material_service as lms
    lms.register_media(db, sound)
    db.commit()
    # Terdaftar sebagai satu paket di daftar paket Simulasi JFT
    listed = client.post(f"{P}/setup/packages", json={"kind": "jft"}).json()["packages"]
    assert [(p["title"], p["questions"]) for p in listed] == [("JFT.Simulasi.0001", 60)]
    # Paket yang dipilih dikerjakan utuh, susun otomatis tetap mengikuti format ujian
    plan = client.post(f"{P}/setup/plan", json={"kind": "jft", "source": "pick", "package_ids": [listed[0]["id"]]}).json()
    assert plan["total"] == 60 and [r["got"] for r in plan["rows"]] == [15, 15, 15, 15] and plan["minutes"] == 72
    assert client.post(f"{P}/setup/plan", json={"kind": "jft"}).json()["total"] == 50
    # Nama yang sama tidak ditimpa
    again = _send(client, _zip()).json()
    assert again[0]["added"] is False and db.query(Question).count() == 60
    assert [x["name"] for x in client.get(ADMIN).json()] == ["JFT.Simulasi.0001"]


def test_bad_packs_are_refused_and_only_the_official_account_may_send(client, db):
    register(client, email="siswa@example.com")
    assert _send(client, _zip()).status_code == 403
    client.post("/api/v1/auth/logout")
    register_admin(client)
    wrong = _questions()
    wrong[0]["answer"] = 4
    no_clip = _questions()
    del no_clip[30]["clip"]
    for data in (b"bukan zip", _zip(questions=wrong), _zip(questions=no_clip), _zip(name="../x"), _zip(exam="jlpt"), _zip(audio="audio/lain.mp3")):
        r = _send(client, data)
        assert r.status_code == 422, r.text
    assert db.query(Question).count() == 0
