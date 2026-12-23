"""Jenis materi lengkap di Add Material (docs/81): daftar dari data nyata, materi tulisan guru, dan yang dilihat siswa."""
from sqlalchemy import select

from app.models import ChoukaiExam, ChoukaiQuestion, ChoukaiSection, ChoukaiTemplate, Kanji, MediaAsset, Question, QuestionOption, ReadingPassage, User, Vocabulary, VocabExample
from app.models.enums import AnswerOrigin, Category, ContentOrigin, MediaKind, SourceType
from app.services.lesson_material import reading_type
from tests.conftest import register, register_admin
from tests.test_explainers import mock_ai  # noqa: F401

ADMIN = "/api/v1/admin/explainers"
STUDENT = "/api/v1/study/explainers"
TOPIC = {"kind": "reading", "program": "jlpt", "jlpt_level": 4, "category": "short", "title": "駅前の図書館", "text_ja": "駅前に新しい図書館ができました。毎日九時に開きます。",
         "translation_id": "Ada perpustakaan baru di depan stasiun.", "items": [{"ja": "図書館", "id": "perpustakaan", "en": "library"}]}


def _choices(client, **q):
    r = client.get(f"{ADMIN}/materials", params=q)
    assert r.status_code == 200, r.text
    return r.json()


def _question(category, stem, key=2, **kw):
    q = Question(category=category, stem_ja=stem, answer_origin=AnswerOrigin.USER_VERIFIED, source_type=list(SourceType)[0], **kw)
    q.options = [QuestionOption(position=i, text_ja=f"選択{i}", is_correct=i == key) for i in range(1, 5)]
    return q


def _approve(client, key):
    x = client.post(ADMIN, json={"key": key, "modes": ["quick"]})
    assert x.status_code == 202, x.text
    r = client.post(f"{ADMIN}/{x.json()[0]['id']}/approve")
    assert r.status_code == 200, r.text


def test_reading_from_question_bank(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    owner = db.scalar(select(User.id))
    text = "駅前に新しい図書館ができました。" * 10
    p = ReadingPassage(owner_id=owner, passage_text=text, jlpt_level=3, title="新しい図書館")
    db.add(p)
    db.flush()
    db.add_all([_question(Category.READING, "何ができましたか。", passage_id=p.id, question_order=1), _question(Category.READING, "いつ開きますか。", passage_id=p.id, question_order=2),
                _question(Category.READING, "だれが書きましたか。", passage_ja="古い手紙です。" * 5)])
    db.commit()
    items = _choices(client, kind="reading", level=3)["items"]
    assert [(i["label"], i["questions"], i["group"], i["level"]) for i in items if i["key"] == f"passage:{p.id}"] == [("新しい図書館", 2, "bank", 3)]
    assert len(items) == 2 and next(i for i in items if i["key"].startswith("question:"))["level"] is None  # level tidak ditebak
    assert [i["key"].split(":")[0] for i in _choices(client, kind="reading", level=5)["items"]] == ["question"]
    kind = items[0]["category"]
    assert kind and all(i["category"] == kind for i in _choices(client, kind="reading", level=3, category=kind)["items"])
    s = client.post(f"{ADMIN}/source", json={"key": f"passage:{p.id}"}).json()["source"]
    assert s["kind"] == "reading" and s["level"] == "N3" and s["text"] == text and [q["answer"] for q in s["questions"]] == [2, 2]
    d = client.post("/api/v1/admin/explainer-videos/draft", json={"key": f"passage:{p.id}", "lang": "ja"}).json()
    assert "駅前に新しい図書館" in "".join(x["text"] for x in d["script"])
    _approve(client, f"passage:{p.id}")
    assert client.get(STUDENT, params={"key": f"passage:{p.id}"}).json()[0]["source"]["title"] == "新しい図書館"
    assert client.get(f"{STUDENT}/lessons").json() == []  # tampil di kelas Dokkai, bukan di daftar materi Sensei


def test_reading_type_follows_level():
    assert [reading_type(n, 1) for n in (200, 520, 1000)] == ["short", "mid", "long"]
    assert reading_type(250, 5) == "mid" and reading_type(250, 1) == "short" and reading_type(250, 5, True) == "info"


def test_listening_only_keyed_questions(client, db):
    register_admin(client)
    owner = db.scalar(select(User.id))
    m = MediaAsset(owner_id=owner, title="a", filename="a.mp3", kind=MediaKind.AUDIO, mime_type="audio/mpeg", size_bytes=1, storage_key="k", storage_backend="local")
    t = ChoukaiTemplate(code="t", title="t", sections=[], total_questions=2)
    db.add_all([m, t])
    db.flush()
    e = ChoukaiExam(owner_id=owner, media_id=m.id, template_id=t.id, title="N3 聴解", jlpt_level=3, status="published")
    db.add(e)
    db.flush()
    sec = ChoukaiSection(exam_id=e.id, mondai_number=4, question_count=2, status="detected")
    db.add(sec)
    db.flush()
    a, b = (ChoukaiQuestion(section_id=sec.id, exam_id=e.id, question_number=n, status="detected") for n in (1, 2))
    db.add_all([a, b])
    db.flush()
    db.add(_question(Category.LISTENING, "何と言いますか。", choukai_question_id=a.id))
    db.commit()
    got = _choices(client, kind="listening", level=3)["items"]
    assert [(i["key"], i["label"], i["category"], i["source"]) for i in got] == [(f"choukai:{a.id}", "問題4 1番", "utterance", "N3 聴解")]
    assert _choices(client, kind="listening", level=3, category="task")["items"] == [] == _choices(client, kind="listening", level=2)["items"]
    assert client.post(f"{ADMIN}/source", json={"key": f"choukai:{a.id}"}).status_code == 200


def test_vocabulary_and_kanji(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    v = Vocabulary(lemma="図書館", reading="としょかん", meanings_en=["library"], part_of_speech="noun", jlpt_level=5, origin=ContentOrigin.SOURCE)
    db.add_all([v, Vocabulary(lemma="犬", reading="いぬ", meanings_en=["dog"], jlpt_level=5, origin=ContentOrigin.SOURCE),
                Kanji(character="日", onyomi=["ニチ"], kunyomi=["ひ"], meanings_en=["day"], jlpt_level=5, level_source="waller", position=1)])
    db.flush()
    db.add(VocabExample(vocabulary_id=v.id, sentence_ja="図書館で本を読みます。", translation_en="I read at the library.", source="ai"))
    db.commit()
    assert _choices(client, kind="vocabulary", level=5)["total"] == 2
    assert [i["key"] for i in _choices(client, kind="vocabulary", level=5, q="としょ")["items"]] == [f"vocab:{v.id}"]
    assert [i["key"] for i in _choices(client, kind="kanji", level=5, q="day")["items"]] == ["kanji:日"]
    assert [i["key"] for i in _choices(client, kind="kanji", level=1, q="日")["items"]] == ["kanji:日"]  # ditulis langsung: semua level
    s = client.post(f"{ADMIN}/source", json={"key": f"vocab:{v.id}"}).json()["source"]
    assert s["reading"] == "としょかん" and s["examples"][0]["ja"] == "図書館で本を読みます。" and s["facts"][0]["text"].startswith("Nomina")
    _approve(client, f"vocab:{v.id}")
    assert [(x["key"], x["kind"], x["level"]) for x in client.get(f"{STUDENT}/lessons", params={"kind": "vocabulary"}).json()] == [(f"vocab:{v.id}", "vocabulary", "N5")]


def test_teacher_topic_flow(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    d = client.post(f"{ADMIN}/topics/suggest", json={k: TOPIC[k] for k in ("kind", "program", "jlpt_level", "category", "title")})
    assert d.status_code == 200 and d.json()["text_ja"] and "text_ja" in d.json()["ai_fields"], d.text
    assert _choices(client, kind="reading", level=4)["items"] == []  # draf belum disimpan
    r = client.post(f"{ADMIN}/topics", json=TOPIC).json()
    key, tid = r["key"], r["id"]
    again = client.post(f"{ADMIN}/topics", json={**TOPIC, "title": " 駅前の 図書館", "text_ja": "lain"}).json()
    assert again["key"] == key and not again["created"] and again["text_ja"] == TOPIC["text_ja"]
    assert [i["key"] for i in _choices(client, kind="reading", level=4, category="short")["items"]] == [key]
    assert _choices(client, kind="reading", level=4, program="jft")["items"] == []
    assert client.get(f"{STUDENT}/lessons").json() == []
    _approve(client, key)
    assert client.delete(f"{ADMIN}/topics/{tid}").status_code == 409
    e = client.put(f"{ADMIN}/topics/{tid}", json={**TOPIC, "meaning_id": "Perpustakaan baru"})
    assert e.status_code == 200 and client.get(f"{ADMIN}/topics/{tid}").json()["meaning_id"] == "Perpustakaan baru"

    register(client, email="siswa@example.com")
    client.post("/api/v1/auth/login", json={"email": "siswa@example.com", "password": "Password123"})
    got = client.get(f"{STUDENT}/lessons", params={"kind": ["reading", "listening"], "program": "jlpt"}).json()
    assert [(x["key"], x["level"], x["source"]["text"]) for x in got] == [(key, "N4", TOPIC["text_ja"])]
    assert client.get(f"{STUDENT}/lessons", params={"program": "jft"}).json() == []
    for call in (client.get(f"{ADMIN}/materials", params={"kind": "reading"}), client.post(f"{ADMIN}/topics", json=TOPIC), client.get(f"{ADMIN}/topics/{tid}"),
                 client.put(f"{ADMIN}/topics/{tid}", json=TOPIC), client.delete(f"{ADMIN}/topics/{tid}"), client.post(f"{ADMIN}/topics/suggest", json=TOPIC)):
        assert call.status_code == 403


def test_topic_rules_and_video_without_text(client, db):
    register_admin(client)
    talk = {"kind": "conversation", "program": "jft", "jlpt_level": 4, "category": "office", "title": "会社で電話をする"}
    assert client.post(f"{ADMIN}/topics", json=talk).status_code == 422
    key = client.post(f"{ADMIN}/topics", json={**talk, "from_video": True}).json()["key"]
    assert _choices(client, kind="conversation", program="jft", level=4)["items"][0]["empty"]
    p = client.post(f"{ADMIN}/source", json={"key": key}).json()
    assert p["source"]["level"] == "JFT A2" and "masih kosong" in p["warnings"][0]
    assert client.post("/api/v1/admin/explainer-videos/draft", json={"key": key, "lang": "id"}).status_code == 200
    kana = {"kind": "kana", "program": "foundation", "title": "拗音", "items": [{"ja": "きゃ"}]}
    assert client.post(f"{ADMIN}/topics", json=kana).json()["jlpt_level"] is None
    for bad in ({**kana, "program": "jlpt", "jlpt_level": 5}, {**talk, "category": "short"}, {**talk, "jlpt_level": None}, {**talk, "title": "　"}):
        assert client.post(f"{ADMIN}/topics", json={**bad, "from_video": True}).status_code == 422
