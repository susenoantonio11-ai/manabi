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


def _send(client, data, replace=False):
    return client.post(f"{ADMIN}/upload{'?replace=true' if replace else ''}", files={"file": ("paket.zip", data, "application/zip")})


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


def test_replace_updates_the_same_questions_in_place(client, db):
    """Ganti isi paket (docs/198): soal yang sama diperbarui, tidak ada soal, paket, atau audio kedua."""
    register_admin(client)
    assert _send(client, _zip()).status_code == 201
    ids = [q.id for q in db.query(Question).order_by(Question.question_order)]
    sounds = db.query(MediaAsset).filter_by(title="JFT-choukai-Simulasi.0001").count()
    new = _questions()
    for q in new:
        q["stem"] = "あたらしい " + q["stem"]
    new[0]["answer"] = 3
    out = _send(client, _zip(questions=new), replace=True)
    assert out.status_code == 201, out.text
    assert [(x["name"], x["questions"], x["added"], x["replaced"]) for x in out.json()] == [("JFT.Simulasi.0001", 60, False, True)]
    db.expire_all()
    after = db.query(Question).order_by(Question.question_order).all()
    assert [q.id for q in after] == ids and all(q.stem_ja.startswith("あたらしい ") for q in after)
    assert [o.position for o in after[0].options if o.is_correct] == [3]
    assert db.query(MediaAsset).filter_by(title="JFT-choukai-Simulasi.0001").count() == sounds
    assert len([q for q in after if q.audio_asset_id and q.audio_end_ms > q.audio_start_ms]) == 15
    listed = client.post(f"{P}/setup/packages", json={"kind": "jft"}).json()["packages"]
    assert [(p["title"], p["questions"]) for p in listed] == [("JFT.Simulasi.0001", 60)]
    # Jumlah soal berbeda ditolak, isi lama tetap
    assert _send(client, _zip(questions=new[:50] + new[51:]), replace=True).status_code in (409, 422)
    assert db.query(Question).count() == 60
    # Paket yang belum ada tetap dimasukkan sebagai paket baru
    fresh = _send(client, _zip(name="JFT.Simulasi.0002", audio_title="JFT-choukai-Simulasi.0002"), replace=True).json()
    assert fresh[0]["added"] is True and fresh[0]["replaced"] is False


JLPT_N4 = [("kanji", "kanji_reading", 7), ("kanji", "orthography", 5), ("vocabulary", "context", 8), ("vocabulary", "paraphrase", 4), ("vocabulary", "usage", 4),
           ("grammar", "fill_blank", 13), ("grammar", "sentence_order", 4), ("grammar", "text_grammar", 4), ("reading", "comprehension", 6),
           ("reading", "info_retrieval", 2), ("listening", "listening_task", 8), ("listening", "listening_point", 7), ("listening", "listening_utterance", 5),
           ("listening", "quick_response", 8)]


def _jlpt(name="JLPT.N4.Simulasi.0001", level=4, extra=0, **change):
    qs, at = [], 0
    for cat, kind, n in JLPT_N4:
        for i in range(n + (extra if kind == "fill_blank" else 0)):
            q = {"category": cat, "kind": kind, "prompt": "Pilih jawaban yang tepat.", "stem": f"これは {kind} {i} です。", "options": ["あ", "い", "う", "え"], "answer": 1,
                 "why": "Karena あ."}
            if cat == "reading":
                q["passage"] = f"ぶんしょう {kind} {i}"
            if cat == "listening":
                q["clip"] = [at, at + 200]
                at += 250
            qs.append(q)
    return _zip(name, exam="jlpt", level=level, audio_title=f"JLPT-N{level}-choukai-Simulasi.0001", seconds=9, questions=qs, **change)


def test_one_door_also_takes_jlpt_packs_per_level(client, db):
    """Satu pintu (docs/198): paket JLPT masuk ke daftar paket Simulasi JLPT di levelnya, tidak bercampur dengan JFT."""
    register_admin(client)
    assert _send(client, _zip()).status_code == 201
    r = _send(client, _jlpt(extra=3))
    assert r.status_code == 201, r.text
    assert [(x["name"], x["questions"], x["added"]) for x in r.json()] == [("JLPT.N4.Simulasi.0001", 88, True)]
    sound = db.query(MediaAsset).filter_by(title="JLPT-N4-choukai-Simulasi.0001").one()
    folder = db.get(MediaFolder, sound.folder_id)
    assert (folder.name, db.get(MediaFolder, folder.parent_id).name) == ("JLPT-N4-choukai-Simulasi", "JLPT-choukai-Simulasi")
    shelves = {x["name"]: (x["exam"], x["level"]) for x in client.get("/api/v1/admin/exam-packs").json()}
    assert shelves == {"JFT.Simulasi.0001": ("jft", None), "JLPT.N4.Simulasi.0001": ("jlpt", 4)}

    def listed(**b):
        return [(p["title"], p["questions"]) for p in client.post(f"{P}/setup/packages", json=b).json()["packages"]]
    assert listed(kind="jlpt", level=4) == [("JLPT.N4.Simulasi.0001", 88)]
    assert listed(kind="jlpt", level=3) == [] and listed(kind="jft") == [("JFT.Simulasi.0001", 60)]
    # Paket yang dipilih dikerjakan utuh dengan waktu resmi tiap kertas, susun otomatis mengikuti format
    pid = client.post(f"{P}/setup/packages", json={"kind": "jlpt", "level": 4}).json()["packages"][0]["id"]
    plan = client.post(f"{P}/setup/plan", json={"kind": "jlpt", "level": 4, "source": "pick", "package_ids": [pid]}).json()
    assert plan["total"] == 88 and [r["minutes"] for r in plan["rows"] if r["got"]] == [25, 55, 35]
    assert client.post(f"{P}/setup/plan", json={"kind": "jlpt", "level": 4}).json()["total"] == 85
    # Nama, level, dan jenis soal harus cocok dengan ujiannya
    for data in (_jlpt(name="JLPT.N3.Simulasi.0001"), _jlpt(name="JFT.N4.Simulasi.0002"), _jlpt(name="JLPT.N4.JFT.0002"), _zip(name="JLPT.N4.Simulasi.0002"),
                 _zip(name="Simulasi.0009"), _zip(name="JLPT.N4.Simulasi.0003", exam="jlpt")):
        assert _send(client, data).status_code == 422


def test_pack_is_reviewed_and_published_by_the_official_account(client, db):
    """Tinjau dulu (docs/207): isi paket terbaca lengkap, siswa hanya melihatnya setelah diterbitkan, dan bisa ditarik lagi."""
    register(client, email="siswa@example.com")
    client.post("/api/v1/auth/logout")
    register_admin(client)
    rid = _send(client, _jlpt()).json()[0]["record_id"]

    def seen_by_student():
        client.post("/api/v1/auth/logout")
        client.post("/api/v1/auth/login", json={"email": "siswa@example.com", "password": "Password123"})
        out = [p["title"] for p in client.post(f"{P}/setup/packages", json={"kind": "jlpt", "level": 4}).json()["packages"]]
        assert client.get(f"{ADMIN}/{rid}").status_code == 403
        assert client.put(f"{ADMIN}/{rid}/published", json={"published": True}).status_code == 403
        client.post("/api/v1/auth/logout")
        client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
        return out

    pack = client.get(f"{ADMIN}/{rid}").json()
    assert pack["published"] is True and [x["no"] for x in pack["items"]] == list(range(1, 86))
    read = next(x for x in pack["items"] if x["category"] == "reading")
    heard = next(x for x in pack["items"] if x["category"] == "listening")
    assert read["passage"].startswith("ぶんしょう") and read["answer"] == 1 and read["explanation"] == "Karena あ." and read["options"] == ["あ", "い", "う", "え"]
    assert heard["audio_asset_id"] and heard["audio_end_ms"] > heard["audio_start_ms"]
    assert seen_by_student() == ["JLPT.N4.Simulasi.0001"]
    out = client.put(f"{ADMIN}/{rid}/published", json={"published": False})
    assert out.status_code == 200 and out.json()["published"] is False
    assert client.get(ADMIN).json()[0]["published"] is False
    assert seen_by_student() == []
    # Audionya tidak bisa diterbitkan sendiri selama paketnya ditinjau, karena soal mendengarnya akan ikut terlihat
    from app.models import LearningMaterial
    from app.services import learning_material_service as lms
    sound = db.query(MediaAsset).filter_by(title="JLPT-N4-choukai-Simulasi.0001").one()
    lms.register_media(db, sound)
    db.commit()
    mid = db.query(LearningMaterial).filter_by(media_asset_id=sound.id).one().id
    held = client.post(f"/api/v1/content-studio/items/{mid}/publish")
    assert held.status_code == 409 and held.json()["error"]["code"] == "pack_in_review"
    assert seen_by_student() == []
    # Akun official tetap bisa membaca dan mengerjakannya, dan mengganti isinya tidak menerbitkannya
    assert len(client.get(f"{ADMIN}/{rid}").json()["items"]) == 85
    assert client.post(f"{P}/setup/packages", json={"kind": "jlpt", "level": 4}).json()["packages"][0]["questions"] == 85
    assert _send(client, _jlpt(), replace=True).json()[0]["replaced"] is True
    assert seen_by_student() == []
    assert client.put(f"{ADMIN}/{rid}/published", json={"published": True}).json()["published"] is True
    assert seen_by_student() == ["JLPT.N4.Simulasi.0001"]
    assert client.get(f"{ADMIN}/00000000-0000-0000-0000-000000000000").status_code == 404


def test_tip_is_stored_with_the_question_and_survives_a_zip_without_it(client, db):
    """コツ (docs/208): ikut tersimpan dari ZIP, terbaca saat ditinjau, menjadi petunjuk di Persiapan, dan tidak hilang oleh ZIP tanpa コツ."""
    from app.models import QuestionExplanation
    from app.models.enums import ExplanationKind
    import uuid

    from app.services import study_room
    register_admin(client)
    qs = _questions()
    qs[0]["tip"] = "Lihat kata sebelum kotak."
    qs[1]["tip"] = "Jawabannya い."            # コツ yang memuat jawabannya tidak menjadi petunjuk sebelum menjawab
    rid = _send(client, _zip(questions=qs)).json()[0]["record_id"]
    items = client.get(f"{ADMIN}/{rid}").json()["items"]
    assert [x["tip"] for x in items[:3]] == ["Lihat kata sebelum kotak.", "Jawabannya い.", ""]
    rows = {e.question_id: e for e in db.query(QuestionExplanation).filter_by(kind=ExplanationKind.EXAM_STRATEGY)}
    assert len(rows) == 2 and rows[uuid.UUID(items[0]["id"])].content["key_points"] == ["Lihat kata sebelum kotak."]
    first, second = (db.get(Question, uuid.UUID(items[i]["id"])) for i in (0, 1))
    assert [h["text"] for h in study_room.build_hints(first, {}, ["Lihat kata sebelum kotak."]) if h["kind"] == "point"] == ["Lihat kata sebelum kotak."]
    assert not [h for h in study_room.build_hints(second, {}, ["Jawabannya い."]) if h["kind"] == "point"]
    qs[0]["tip"] = "Baca kalimat sesudahnya."
    del qs[1]["tip"]
    assert _send(client, _zip(questions=qs), replace=True).json()[0]["replaced"] is True
    db.expire_all()
    assert [x["tip"] for x in client.get(f"{ADMIN}/{rid}").json()["items"][:2]] == ["Baca kalimat sesudahnya.", "Jawabannya い."]
