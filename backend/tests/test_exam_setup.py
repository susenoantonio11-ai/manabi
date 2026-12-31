"""Menu Atur ujianmu (docs/130): susunan menurut format resmi, paket, aturan main, dan kunci yang tidak bocor."""
import json
import uuid
from collections import Counter

from app.models import ExamSession, MediaAsset, Question, User
from app.models.enums import MediaKind
from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion
from tests.conftest import register
from tests.test_practice import _make, _opt

P = "/api/v1/practice"


def _pack(client, db, title, ids, level=None, **patch):
    """Satu paket = koleksi Question Bank."""
    owner = db.query(User).order_by(User.created_at.desc()).first().id
    r = QuestionBankRecord(kind="collection", collection_key=f"t:{uuid.uuid4()}", title=title, jlpt_level=level, owner_id=owner)
    db.add(r)
    db.flush()
    for i in ids:
        db.query(QuestionBankRecordQuestion).filter_by(question_id=uuid.UUID(i)).delete()
        db.add(QuestionBankRecordQuestion(record_id=r.id, question_id=uuid.UUID(i)))
        for k, v in patch.items():
            setattr(db.get(Question, uuid.UUID(i)), k, v)
    db.commit()
    return str(r.id)


def _kinds(client, db, level, title, counts, category):
    ids = []
    for kind, n in counts.items():
        mine = _make(client, n, category)
        for i in mine:
            db.get(Question, uuid.UUID(i)).question_type = kind
        ids += mine
    return _pack(client, db, title, ids, level)


def _start(client, **body):
    r = client.post(f"{P}/setup/start", json=body)
    assert r.status_code == 201, r.text
    return client.get(f"{P}/sessions/{r.json()['id']}").json(), r.json()["room"]


def test_class_exam_follows_the_official_mix_and_many_packages(client, db):
    register(client)
    packs = [_kinds(client, db, 3, f"Paket {n}", {"fill_blank": 8, "sentence_order": 4, "text_grammar": 4}, "grammar") for n in (1, 2, 10)]
    _kinds(client, db, 2, "Level lain", {"fill_blank": 9}, "grammar")
    body = {"kind": "class", "level": 3, "category": "grammar", "count": 22, "seed": 5}
    p = client.post(f"{P}/setup/plan", json=body).json()
    assert [(r["ja"], r["want"], r["got"]) for r in p["rows"]] == [("文の文法１", 13, 13), ("文の文法２", 5, 5), ("文章の文法", 4, 4)]
    assert (p["total"], p["pool"], p["packages_total"], p["minutes"]) == (22, 48, 3, 16)
    assert sum(x["count"] for x in p["packages"]) == 22 and len(p["packages"]) == 3
    s, room = _start(client, **body)
    assert room == "exam" and Counter(i["question_type"] for i in s["items"]) == {"fill_blank": 13, "sentence_order": 5, "text_grammar": 4}
    assert Counter(i["source_title"] for i in s["items"]) == {x["title"]: x["count"] for x in p["packages"]}
    # Seed yang sama = soal yang sama, seed lain = susunan lain
    again = [i["question_id"] for i in _start(client, **body)[0]["items"]]
    assert again == [i["question_id"] for i in s["items"]] != [i["question_id"] for i in _start(client, **{**body, "seed": 6})[0]["items"]]
    # Satu bentuk dimatikan, paket dipilih sendiri, dan paket yang kurang soalnya
    p = client.post(f"{P}/setup/plan", json={**body, "off": ["fill_blank"], "count": 10}).json()
    assert [r["got"] for r in p["rows"]] == [0, 6, 4] and [r["on"] for r in p["rows"]] == [False, True, True]
    p = client.post(f"{P}/setup/plan", json={**body, "source": "pick", "package_ids": packs[:1]}).json()
    assert p["total"] == 16 and [x["title"] for x in p["packages"]] == ["Paket 1"]
    listed = client.post(f"{P}/setup/packages", json=body).json()
    assert [x["title"] for x in listed["packages"]] == ["Paket 1", "Paket 2", "Paket 10"] and listed["next_id"] == packs[0]


def test_jft_takes_the_official_number_of_picture_questions(client, db):
    register(client)
    asset = _image(db)
    for n in range(3):
        pictures = _make(client, 5, "vocabulary")
        for i in pictures:
            db.get(Question, uuid.UUID(i)).image_asset_id = asset
        _pack(client, db, f"JFT Paket {n}", [*pictures, *_make(client, 5, "vocabulary"), *_make(client, 9, "grammar")])
    _pack(client, db, "Bukan ujian itu", _make(client, 9, "vocabulary"), 5)
    p = client.post(f"{P}/setup/plan", json={"kind": "jft", "seed": 1}).json()
    assert [r["ja"] for r in p["rows"]] == ["文字と語彙", "会話と表現", "聴解", "読解"] and p["want"] == 50 and p["packages_total"] == 3
    words = {k["ja"]: (k["want"], k["got"]) for k in p["rows"][0]["kinds"]}
    # Soal gambar dikenali dan diambil. Jenis yang belum ada soalnya diisi jenis lain di bagian yang sama
    assert words["語の意味"][0] == 4 and words["語の意味"][1] >= 4 and sum(g for _, g in words.values()) == 13
    s, room = _start(client, kind="jft", seed=1)
    assert room == "exam" and s["config"]["source"] == "jft" and s["time_limit_seconds"] == p["minutes"] * 60
    assert sum(i["image_asset_id"] is not None for i in s["items"]) == words["語の意味"][1]
    # Bagian yang dimatikan tidak ikut, dan soal JFT tidak masuk ke ujian lain
    assert client.post(f"{P}/setup/plan", json={"kind": "jft", "off": ["words"]}).json()["total"] == 13
    assert client.post(f"{P}/setup/plan", json={"kind": "class", "level": 5, "count": 40}).json()["total"] == 9


def _image(db):
    a = MediaAsset(owner_id=db.query(User).order_by(User.created_at.desc()).first().id, kind=MediaKind.IMAGE, title="a", filename="a.png", storage_backend="local", mime_type="image/png",
                   size_bytes=1, storage_key=f"t/{uuid.uuid4()}.png")
    db.add(a)
    db.commit()
    return a.id


def test_jlpt_papers_time_and_too_few(client, db):
    register(client)
    r = client.post(f"{P}/setup/start", json={"kind": "jlpt", "level": 5})
    assert r.status_code == 422 and r.json()["error"]["code"] == "no_questions"
    for cat in ("kanji", "vocabulary", "grammar", "reading"):
        _pack(client, db, f"Paket {cat}", _make(client, 20, cat), 5)
    p = client.post(f"{P}/setup/plan", json={"kind": "jlpt", "level": 5}).json()
    assert [(r["key"], r["want"], r["got"]) for r in p["rows"]] == [("vocab", 21, 21), ("grammar_reading", 22, 22), ("listening", 24, 0)]
    assert [r["minutes"] for r in p["rows"]] == [20, 40, 0] and p["minutes"] == 60
    s, room = _start(client, kind="jlpt", level=5, scale="half", minutes=30, off=["listening"], audio="free")
    assert room == "mock" and [x["key"] for x in s["timer"]["sections"]] == ["vocab", "grammar_reading"] and s["config"]["audio_replay"] == "free"
    assert sum(x["limit_s"] for x in s["timer"]["sections"]) == 1800 and s["total_questions"] == 21


def test_focus_new_and_wrong(client, db):
    register(client)
    _pack(client, db, "Paket 1", _make(client, 10, "kanji"), 4)
    s, _ = _start(client, kind="quiz", level=4, category="kanji", count=5, reveal="each", seed=1)
    for n, i in enumerate(s["items"]):
        client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 2 if n < 2 else 1)})
    seen, wrong = {i["question_id"] for i in s["items"]}, {i["question_id"] for i in s["items"][:2]}
    new, _ = _start(client, kind="quiz", level=4, category="kanji", count=5, focus=["new"], seed=2)
    assert not seen & {i["question_id"] for i in new["items"]}
    body = {"kind": "quiz", "level": 4, "category": "kanji", "count": 5, "focus": ["wrong"], "seed": 3}
    assert client.post(f"{P}/setup/plan", json=body).json()["matched"] == 2
    assert wrong <= {i["question_id"] for i in _start(client, **body)[0]["items"]}
    pack = client.post(f"{P}/setup/packages", json=body).json()["packages"][0]
    assert (pack["answered"], pack["done"], pack["score"]) == (5, False, 60)


def _leaks(s):
    return any(i["answer"] and (i["answer"]["is_correct"] is not None or i["answer"]["correct_option_id"]) for i in s["items"] if not i["revealed"])


def test_reveal_by_part_and_at_the_end(client, db):
    register(client)
    _kinds(client, db, 3, "Paket", {"fill_blank": 6, "sentence_order": 6}, "grammar")
    base = {"level": 3, "category": "grammar", "count": 6, "seed": 1}
    s, _ = _start(client, kind="class", reveal="part", aids=["furigana"], no_limit=True, **base)
    url = f"{P}/sessions/{s['id']}"
    assert s["config"]["rules"]["aids"] == ["furigana"] and s["time_limit_seconds"] is None
    first = s["config"]["rules"]["parts"][0]
    for i in s["items"]:
        s = client.post(f"{url}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 1)}).json()
    assert s["status"] == "in_progress" and not any(i["revealed"] for i in s["items"]) and not _leaks(s)
    s = client.post(f"{url}/open-part", json={"key": first["key"]}).json()
    assert [i["revealed"] for i in s["items"]] == [n < first["n"] for n in range(6)] and not _leaks(s)
    locked = client.post(f"{url}/answers", json={"question_id": s["items"][0]["question_id"], "option_id": _opt(s["items"][0], 2)})
    assert locked.json()["error"]["code"] == "part_opened"
    assert client.post(f"{url}/submit").json()["correct_count"] == 6
    # Kuis yang jawabannya dibuka di akhir: boleh diganti, tidak terkumpul sendiri
    s, _ = _start(client, kind="quiz", reveal="end", **base)
    url = f"{P}/sessions/{s['id']}"
    for i in s["items"]:
        client.post(f"{url}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 2)})
        s = client.post(f"{url}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 1)}).json()
    assert s["status"] == "in_progress" and not _leaks(s) and s["correct_count"] is None and s["instant_feedback"] is False
    assert client.post(f"{url}/open-part", json={"key": first["key"]}).status_code == 409


def test_simulation_that_opens_every_answer(client, db):
    register(client)
    _pack(client, db, "Paket", _make(client, 30, "grammar"), 1)
    s, _ = _start(client, kind="jlpt", level=1, reveal="each")
    i = s["items"][0]
    s = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 2)}).json()
    assert s["items"][0]["revealed"] and s["status"] == "in_progress" and not any(x["revealed"] for x in s["items"][1:])


def test_prep_opens_the_study_room_and_plan_has_no_question_text(client, db):
    register(client)
    _pack(client, db, "Paket", _make(client, 10, "vocabulary"), 2)
    body = {"kind": "prep", "level": 2, "category": "vocabulary", "count": 5, "reveal": "each"}
    s, room = _start(client, **body)
    assert room == "study" and s["mode"] == "learning" and s["total_questions"] == 5
    # Ruang Belajar memakai nama 問題 setiap soal dan pulang ke halaman Persiapan
    assert s["config"]["prep"]["exam"] == "jlpt" and set(s["config"]["prep"]["mondai"]) == {i["question_id"] for i in s["items"]}
    assert _start(client, **{**body, "minutes": 10})[1] == "exam"
    text = json.dumps(client.post(f"{P}/setup/plan", json=body).json(), ensure_ascii=False)
    assert "問題" not in text and "選択" not in text
    assert db.query(ExamSession).count() == 2


def test_every_automatic_set_is_saved_and_can_be_continued(client, db):
    register(client)
    _pack(client, db, "Paket", _make(client, 40, "grammar"), 1)
    body = {"kind": "jlpt", "level": 1, "seed": 4}
    s, _ = _start(client, **body)
    _start(client, **{**body, "kind": "class", "category": "grammar", "source": "next"})     # paket utuh tidak masuk riwayat soal otomatis
    ids = [i["question_id"] for i in s["items"]]
    client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": ids[0], "option_id": _opt(s["items"][0], 1)})
    [saved] = client.get(f"{P}/setup/history").json()
    assert (saved["total"], saved["answered"], saved["in_progress"], saved["score"], saved["setup"]["seed"]) == (len(ids), 1, True, None, 4)
    url = f"{P}/setup/history/{saved['id']}/resume"
    assert client.post(url).json() == {"id": s["id"], "room": "mock"}
    client.post(f"{P}/sessions/{s['id']}/submit")
    again = client.post(url).json()
    new = client.get(f"{P}/sessions/{again['id']}").json()
    assert again["id"] != s["id"] and [i["question_id"] for i in new["items"]] == ids and new["timer"]["sections"][0]["used_s"] == 0
    [saved] = client.get(f"{P}/setup/history").json()
    assert (saved["attempts"], saved["score"], saved["in_progress"], saved["session_id"]) == (1, round(100 / len(ids)), True, again["id"])
    register(client, "lain@example.com")
    assert client.get(f"{P}/setup/history").json() == [] and client.post(url).status_code == 404


def test_guard_is_forced_for_exams_and_counts_every_exit(client, db):
    """Penjaga ujian (docs/225): siswa tidak bisa mematikannya di ujian kelas, keluar dicatat, dan lewat batas dikumpulkan."""
    register(client)
    _kinds(client, db, 3, "Paket penjaga", {"fill_blank": 8}, "grammar")
    body = {"kind": "class", "level": 3, "category": "grammar", "count": 5, "seed": 1}
    off = {"on": False, "full": False, "leave": False, "copy": False, "limit": 1, "after": "submit"}
    db.query(User).order_by(User.created_at.desc()).first().role = "learner"
    db.commit()
    s, _ = _start(client, **body, guard=off)
    assert s["config"]["rules"]["guard"] == {"on": True, "full": True, "leave": True, "copy": True, "limit": 1, "after": "submit"}
    hit = lambda sid, **e: client.post(f"{P}/sessions/{sid}/guard", json=e).json()  # noqa: E731
    assert hit(s["id"], kind="copy") == {"leave": 0, "full": 0, "copy": 1, "seconds": 0, "warnings": 0, "closed": False}
    assert hit(s["id"], kind="leave", seconds=12)["warnings"] == 1
    out = hit(s["id"], kind="full", seconds=3)
    assert (out["warnings"], out["seconds"], out["closed"]) == (2, 15, True)
    done = client.get(f"{P}/sessions/{s['id']}").json()
    assert done["status"] == "submitted" and (done["guard_log"]["leave"], done["guard_log"]["full"]) == (1, 1)
    # Ujian yang sudah selesai tidak dicatat lagi
    assert hit(s["id"], kind="leave", seconds=1)["warnings"] == 2
    # Kuis bebas dimatikan, Persiapan awalnya mati, dan sesi tanpa aturan tidak mencatat apa pun
    quiz, _ = _start(client, **{**body, "kind": "quiz"}, guard=off)
    assert quiz["config"]["rules"]["guard"]["on"] is False and hit(quiz["id"], kind="leave", seconds=9)["warnings"] == 0
    assert _start(client, **{**body, "kind": "prep"})[0]["config"]["rules"]["guard"]["on"] is False
    # Mengerjakan ulang mulai dari catatan kosong
    again = client.post(f"{P}/setup/history/{s['id']}/resume").json()["id"]
    assert client.get(f"{P}/sessions/{again}").json()["guard_log"] is None
