"""Buku tata bahasa N4 (docs/144): satu paket mengisi pembaca buku, Grammar Library, draf soal, dan naskah video. Isi di sini contoh, bukan isi buku."""
import io
import json
import uuid
import zipfile

from sqlalchemy import func, select

from app.models import ExplainerVideo, GrammarPattern, Question, QuizDraft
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


def _pack(teacher):
    m = {"format": "manabi-book/1", "slug": "bunpou-n4", "title": "文法 N4", "edition": "1", "sections": [{"id": "n4-1", "title": "1"}], "anchors": {}, "audio": ["j1"]}
    files = {"manabi-book.json": json.dumps(m), "buku.css": "p{color:#000}", "bagian/n4-1.json": part(), "suara/j1.mp3": MP3, "guru.json": json.dumps(teacher, ensure_ascii=False)}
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
    assert ready["style"] == "tebak dulu" and ready["text"].startswith(OPENING) and ready["draft_id"] is None and 0 < ready["seconds"] < 70
    assert get(two) is None and get("grammar:lain") is None

    plain = client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "id"}).json()  # naskah yang sedang ditulis guru tidak disentuh
    d = client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "ja", "book": True}).json()
    assert d["id"] != plain["id"] and d["lang"] == "id" and d["maker"]["sheet"] and d["maker"]["written"]
    assert [p["text"] for p in d["script"]] == ["皆さん、こんにちは！", "Hari ini kita belajar contoh.", "またね。"]  # tanpa salam ganda
    assert d["script"][0]["rich"] == OPENING
    assert get(one)["draft_id"] == client.post(f"{VIDEOS}/draft", json={"key": one, "lang": "id", "book": True}).json()["id"] == d["id"]
    assert client.post(f"{VIDEOS}/draft", json={"key": two, "lang": "id", "book": True}).status_code == 404

    x = db.get(ExplainerVideo, uuid.UUID(d["id"]))
    x.status = "approved"
    db.commit()
    assert get(one) is None
