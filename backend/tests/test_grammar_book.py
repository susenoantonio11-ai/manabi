"""Buku tata bahasa N4, N3, N2, dan N1 (docs/144, docs/146, docs/150, docs/157): satu paket mengisi pembaca buku, Grammar Library, draf soal, dan naskah video. Isi di sini contoh, bukan isi buku."""
import io
import json
import uuid
import zipfile

import pytest
from sqlalchemy import func, select

from app.models import ExplainerVideo, GrammarPattern, Question, QuizDraft, User
from app.services import grammar_book
from tests.conftest import register_admin
from tests.test_curriculum import ADMIN, SITE, _add
from tests.test_curriculum import _part as part
from tests.test_s3_storage import MP3, s3, s3_server  # noqa: F401

VIDEOS = "/api/v1/admin/explainer-videos"
OPENING = "[warm] 皆さん、こんにちは！"


def _question(i, n=1, **kw):
    return {"id": f"p{n}-{i}", "n": n, "kind": "fill_blank", "stem_ja": f"例{i}（　　）。", "options": ["あ", "い", "う", "え"], "answer": 1,
            "translation_id": "Contoh.", "explanation_id": "Karena contoh."} | kw


def _teacher(**change):
    draft = {"pattern": "～テスト形", "meaning_id": "contoh arti", "formation": "動詞 + テスト形", "explanation": "Penjelasan contoh.",
             "examples": [{"ja": "これはテスト形です。", "id": "Ini contoh."}]}
    return {"format": "manabi-grammar/1", "patterns": [{"n": 1, "week": 1, "draft": draft}, {"n": 2, "week": 1, "draft": draft | {"pattern": "～ので"}}],
            "weeks": [{"n": 1, "title": "Contoh", "questions": [_question(1), _question(2)]}],
            "scripts": {"1": {"style": "tebak dulu", "lines": [OPENING, "Hari ini kita belajar contoh. [pause 0.5s]", "またね。"]}}} | change


def _pack(teacher, level=4):
    m = {"format": "manabi-book/1", "slug": f"bunpou-n{level}", "title": f"文法 N{level}", "edition": "1", "sections": [{"id": f"n{level}-1", "title": "1"}], "anchors": {}, "audio": ["j1"]}
    files = {"manabi-book.json": json.dumps(m), "buku.css": "p{color:#000}", f"bagian/n{level}-1.json": part(), "suara/j1.mp3": MP3, "guru.json": json.dumps(teacher, ensure_ascii=False)}
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for name, data in files.items():
            if data is not None:
                z.writestr(name, data)
    return b.getvalue()


def test_one_package_fills_everything_and_never_overwrites(client, db, s3):  # noqa: F811
    register_admin(client)
    intro = _add(client).json()
    r = _add(client, _pack(_teacher()))
    assert r.status_code == 201 and r.json()["slug"] == "bunpou-n4", r.text
    assert client.get(SITE).json()["version"] == intro["id"]  # dua buku, masing-masing punya edisi yang tayang
    info = client.get(f"{SITE}?book=bunpou-n4").json()
    assert info["version"] == r.json()["id"] and [(p["n"], p["week"]) for p in info["patterns"]] == [(1, 1), (2, 1)]
    assert client.get(f"{SITE}/{info['version']}/sections/n4-1").status_code == 200
    assert client.get(f"{SITE}?book=lain").status_code == 422

    gid = info["patterns"][0]["grammar_id"]
    g = client.get(f"/api/v1/grammar/{gid}").json()
    assert (g["pattern"], g["jlpt_level"], g["meaning_id"]) == ("～テスト形", 4, "contoh arti")

    # paket diperbarui: tulisan yang sudah ada tetap, pola dan draf tidak menjadi ganda, tanda periksa hilang hanya pada soal yang berubah
    d = db.scalar(select(QuizDraft))
    d.items = [{**x, "checked": True} for x in d.items]
    db.commit()
    new = _teacher(weeks=[{"n": 1, "title": "Contoh", "questions": [_question(1), _question(2, answer=2)]}])
    new["patterns"][0]["draft"]["meaning_id"] = "arti lain"
    assert _add(client, _pack(new)).status_code == 201
    db.expire_all()
    assert db.scalar(select(func.count()).select_from(QuizDraft)) == 1
    assert [x["checked"] for x in db.scalar(select(QuizDraft)).items] == [True, False]
    assert [x.meaning_id for x in db.scalars(select(GrammarPattern).where(GrammarPattern.pattern == "～テスト形"))] == ["contoh arti"]


def test_n3_book_lives_beside_the_n4_book(client, db, s3):  # noqa: F811
    register_admin(client)
    n4 = _add(client, _pack(_teacher())).json()
    t = _teacher(weeks=[{"n": 1, "title": "Contoh", "questions": [_question(3), _question(4), _question(5)]}])
    t["patterns"][0]["draft"]["pattern"] = "～テスト三級"
    n3 = _add(client, _pack(t, 3)).json()
    a, b = (client.get(f"{SITE}?book=bunpou-n{level}").json() for level in (4, 3))
    assert (a["version"], b["version"]) == (n4["id"], n3["id"])
    # pola baru masuk di level bukunya, pola yang sudah ada di Grammar Library dipakai bersama dan tidak menjadi ganda
    assert a["patterns"][1]["grammar_id"] == b["patterns"][1]["grammar_id"]
    ga, gb = (client.get(f"/api/v1/grammar/{x['patterns'][0]['grammar_id']}").json() for x in (a, b))
    assert (ga["pattern"], ga["jlpt_level"], gb["pattern"], gb["jlpt_level"]) == ("～テスト形", 4, "～テスト三級", 3)
    assert sorted(len(d.items) for d in db.scalars(select(QuizDraft))) == [2, 3]
    for x in (a, b):
        key = f"grammar:{x['patterns'][0]['grammar_id']}"
        assert client.get(f"{VIDEOS}/ready-script", params={"key": key}).json()["style"] == "tebak dulu"
    # pemilih pola di Tambah Materi berisi pola yang sama persis dengan kelasnya, urutannya sama dengan GET /grammar (docs/147)
    # pola di luar buku dihapus dari kelas dan pemilihnya, kecuali yang sudah punya video atau sedang dibuka
    url = "/api/v1/admin/explainers/patterns"
    other, filmed = (client.post(url, json={"program": "jlpt", "jlpt_level": 3, "pattern": p, "meaning_id": "contoh"}).json()["item"]["id"] for p in ("～luar buku", "～bervideo"))
    db.add(ExplainerVideo(target_key=f"grammar:{filmed}", lang="id", status="review", title="Contoh", source={}, source_hash="x", filename="v.mp4", size_bytes=1, mime_type="video/mp4",
                          storage_backend="s3", created_by=db.scalar(select(User.id))))
    db.commit()
    assert client.get(f"{SITE}?book=bunpou-n3").json()["with_video"] == [filmed] and client.get(SITE).json()["with_video"] == []
    assert other in [c["item"]["id"] for c in client.get(url, params={"level": 3, "keep": other}).json()]
    every = client.get("/api/v1/grammar").json()
    for level, x in ((4, a), (3, b)):
        book = {p["grammar_id"] for p in x["patterns"]}
        rows = client.get(url, params={"level": level}).json()
        assert all(c["in_class"] for c in rows)
        assert [c["item"]["id"] for c in rows] == [g["id"] for g in every if g["id"] in book or (level == 3 and g["id"] == filmed)]
    n2 = client.get(url, params={"level": 2}).json()  # level tanpa buku tetap memuat nama katalog
    assert len(n2) > 40 and not any(c["in_class"] for c in n2)
    # memperbarui satu buku tidak menyentuh yang lain
    assert _add(client, _pack(t, 3)).status_code == 201
    assert client.get(f"{SITE}?book=bunpou-n4").json()["version"] == n4["id"]
    db.expire_all()
    assert len(list(db.scalars(select(QuizDraft)))) == 2


@pytest.mark.parametrize("level", [2, 1])
def test_book_closes_its_picker_to_its_own_patterns(client, db, s3, level):  # noqa: F811
    register_admin(client)
    n4 = _add(client, _pack(_teacher())).json()
    t = _teacher()
    t["patterns"][0]["draft"]["pattern"] = "～テスト上級"
    book = _add(client, _pack(t, level))
    assert book.status_code == 201 and book.json()["slug"] == f"bunpou-n{level}", book.text
    info = client.get(f"{SITE}?book=bunpou-n{level}").json()
    assert info["version"] == book.json()["id"] and client.get(f"{SITE}?book=bunpou-n4").json()["version"] == n4["id"]
    first = client.get(f"/api/v1/grammar/{info['patterns'][0]['grammar_id']}").json()
    assert (first["pattern"], first["jlpt_level"]) == ("～テスト上級", level)
    # sebelum bukunya ada, pemilih level itu memuat nama katalog, sekarang hanya pola di buku (docs/147)
    rows = client.get("/api/v1/admin/explainers/patterns", params={"level": level}).json()
    assert {c["item"]["id"] for c in rows} == {p["grammar_id"] for p in info["patterns"]} and all(c["in_class"] for c in rows)


def test_broken_teacher_file_never_goes_live(client, s3):  # noqa: F811
    register_admin(client)
    for bad in (_teacher(format="lain"), _teacher(patterns=[]), _teacher(scripts={"9": {"style": "x", "lines": ["a", "b", "c"]}}), _teacher(weeks=[{"n": 1, "title": "x", "questions": [_question(1, kind="lain")]}])):
        r = _add(client, _pack(bad))
        assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected"
    assert client.get(f"{SITE}?book=bunpou-n4").json()["version"] is None


def test_questions_are_published_with_their_pattern_but_not_for_simulation(client, db, s3):  # noqa: F811
    register_admin(client)
    _add(client, _pack(_teacher()))
    gid = client.get(f"{SITE}?book=bunpou-n4").json()["patterns"][0]["grammar_id"]
    d = client.get("/api/v1/admin/quizzes").json()[0]
    ids = [x["id"] for x in client.get(f"/api/v1/admin/quizzes/{d['id']}").json()["items"]]
    assert client.post(f"/api/v1/admin/quizzes/{d['id']}/check", json={"ids": ids, "checked": True}).status_code == 200
    r = client.post(f"/api/v1/admin/quizzes/{d['id']}/publish", json={"folder_id": None})
    assert r.status_code == 200, r.text
    rows = list(db.scalars(select(Question)))
    assert len(rows) == 2 and {str(g.id) for q in rows for g in q.grammar_patterns} == {gid}
    assert list(db.scalars(select(Question.id).where(grammar_book.not_printed()))) == []


def test_ready_script_appears_until_the_pattern_has_a_video(client, db, s3):  # noqa: F811
    register_admin(client)
    _add(client, _pack(_teacher()))
    one, two = (f"grammar:{p['grammar_id']}" for p in client.get(f"{SITE}?book=bunpou-n4").json()["patterns"])
    get = lambda key: client.get(f"{VIDEOS}/ready-script", params={"key": key}).json()  # noqa: E731
    ready = get(one)
    assert ready["style"] == "tebak dulu" and ready["text"].startswith(OPENING) and ready["draft_id"] is None and 0 < ready["seconds"] <= 70 and ready["left"] == []
    # Naskah buku mengikuti penjelasan materinya (docs/236): poin yang belum diucapkan ditambahkan sesudah salam dan sebelum penutup
    lines = ready["text"].split("\n")
    assert ready["added"] == 3 and lines[-1] == "またね。" and lines[1:4] == ["Artinya, contoh arti.", "Rumusnya, 動詞 ditambah テスト形。", "これはテスト形です。 Ini contoh."]
    assert get(two) is None and get("grammar:lain") is None

    plain = client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "id"}).json()  # naskah yang sedang ditulis guru tidak disentuh
    d = client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "ja", "book": True}).json()
    assert d["id"] != plain["id"] and d["lang"] == "id" and d["maker"]["sheet"] and d["maker"]["written"]
    assert [p["text"] for p in d["script"]] == ["皆さん、こんにちは！", *lines[1:4], "Hari ini kita belajar contoh.", "またね。"]  # tanpa salam ganda
    assert d["maker"]["unsaid"] == [] and get(one)["added"] == 0
    assert d["script"][0]["rich"] == OPENING
    assert get(one)["draft_id"] == client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "id", "book": True}).json()["id"] == d["id"]
    assert client.post(f"{VIDEOS}/draft", json={"key": two, "lang": "id", "book": True}).status_code == 404

    x = db.get(ExplainerVideo, uuid.UUID(d["id"]))
    x.status = "approved"
    db.commit()
    assert get(one) is None
