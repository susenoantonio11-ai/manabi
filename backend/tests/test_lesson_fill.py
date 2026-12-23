"""Semua topik bisa dibuatkan naskah AI, juga yang baru berupa judul (docs/84)."""
import pytest
from sqlalchemy import select

from app.models import GrammarPattern, Kanji, ReadingPassage, User, Vocabulary
from app.models.enums import Category, ContentOrigin, GrammarLevelSource, VerificationStatus
from app.services.explainer_service import AI_WRITTEN
from tests.conftest import register_admin
from tests.test_explainers import mock_ai  # noqa: F401
from tests.test_lesson_material import ADMIN, STUDENT, _question

VIDEO = "/api/v1/admin/explainer-videos"
TOPICS = [("vocabulary", "jlpt", 3, "料理の言葉"), ("reading", "jlpt", 3, "ごみの分け方"), ("listening", "jlpt", 2, "駅のアナウンス"),
          ("conversation", "jft", 4, "病院の受付で"), ("kana", "foundation", None, "か行のことば")]


def _pattern(client, name="～間", level=1):
    r = client.post(f"{ADMIN}/patterns", json={"pattern": name, "program": "jlpt", "jlpt_level": level, "from_video": True})
    assert r.status_code in (200, 201), r.text
    return r.json()["key"]


def _video_script(client, key, lang="id"):
    x = client.post(f"{VIDEO}/draft", json={"key": key, "lang": lang}).json()
    r = client.post(f"{VIDEO}/{x['id']}/write", json={"request": "", "seconds": 60})
    assert r.status_code == 200, r.text
    return r.json()


def _scenes(client, key, **kw):
    r = client.post(ADMIN, json={"key": key, "modes": ["quick"], **kw})
    assert r.status_code == 202, r.text
    x = client.get(f"{ADMIN}/{r.json()[0]['id']}").json()
    assert x["status"] == "review", x["error"]
    return x


def _warned(x):
    return AI_WRITTEN in [i["message"] for i in x["issues"]]


def test_pattern_with_only_a_name(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    key = _pattern(client)
    assert "masih kosong" in client.post(f"{ADMIN}/source", json={"key": key}).json()["warnings"][0]
    x = _video_script(client, key)
    assert x["maker"]["unsourced"] and x["source"]["meaning"]["id"] and x["source"]["examples"]
    assert x["source"]["examples"][0]["ja"] in "".join(p["text"] for p in x["script"])
    # Isinya tersimpan sebagai draf: bisa diperiksa guru, belum terlihat siswa, dan tidak ditulis dua kali
    g = db.scalar(select(GrammarPattern).where(GrammarPattern.pattern == "～間"))
    assert g.meaning_id and g.verification_status == VerificationStatus.NEEDS_REVIEW and g.field_origin["meaning_id"] == "ai_generated"
    s = client.post(f"{ADMIN}/source", json={"key": key}).json()
    assert s["warnings"][0] == AI_WRITTEN
    y = _scenes(client, key)
    assert _warned(y) and not y["stale"] and y["source"]["meaning"] == x["source"]["meaning"]
    assert client.post(f"{ADMIN}/{y['id']}/approve").status_code == 200
    db.refresh(g)
    assert g.verification_status == VerificationStatus.VERIFIED  # disetujui bersama naskahnya


def test_pattern_with_only_a_name_in_every_mode(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    key = _pattern(client)
    r = client.post(ADMIN, json={"key": key, "modes": ["quick", "steps", "deep"]})
    rows = [client.get(f"{ADMIN}/{x['id']}").json() for x in r.json()]
    assert [x["status"] for x in rows] == ["review"] * 3 and all(_warned(x) and not x["stale"] for x in rows)


def test_teacher_text_is_kept(client, db, mock_ai):  # noqa: F811
    """Pola yang artinya ditulis guru tetapi tanpa contoh: polanya tidak berubah, contoh AI hanya untuk naskah ini."""
    register_admin(client)
    r = client.post(f"{ADMIN}/patterns", json={"pattern": "～間", "program": "jlpt", "jlpt_level": 3, "meaning_id": "selama"}).json()
    y = _scenes(client, r["key"])
    assert y["source"]["meaning"]["id"] == "selama" and y["source"]["examples"] and _warned(y) and not y["stale"]
    g = db.scalar(select(GrammarPattern).where(GrammarPattern.pattern == "～間"))
    assert g.meaning_id == "selama" and not g.examples and g.level_source == GrammarLevelSource.USER


@pytest.mark.parametrize(("kind", "program", "level", "title"), TOPICS)
def test_every_teacher_topic_with_only_a_title(client, db, mock_ai, kind, program, level, title):  # noqa: F811
    register_admin(client)
    key = client.post(f"{ADMIN}/topics", json={"kind": kind, "program": program, "jlpt_level": level, "title": title, "from_video": True}).json()["key"]
    x = _video_script(client, key)
    assert x["maker"]["unsourced"] and (x["source"]["text"] or x["source"]["examples"])
    y = _scenes(client, key)
    assert _warned(y) and not y["stale"]
    assert client.get(f"{STUDENT}/lessons").json() == []


def test_words_and_kanji_without_examples(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    v = Vocabulary(lemma="犬", reading="いぬ", meanings_en=["dog"], jlpt_level=5, origin=ContentOrigin.SOURCE)
    db.add_all([v, Kanji(character="犬", jlpt_level=5, level_source="user", stroke_count=4, onyomi=["ケン"], kunyomi=["いぬ"], meanings_en=["dog"])])
    db.commit()
    for key in (f"vocab:{v.id}", "kanji:犬"):
        assert _video_script(client, key)["maker"]["unsourced"]
        y = _scenes(client, key)
        assert y["source"]["examples"] and y["source"]["meaning"]["en"] == "dog" and _warned(y) and not y["stale"]
        assert not client.post(f"{ADMIN}/source", json={"key": key}).json()["source"]["examples"]  # data kata tidak berubah


def test_lesson_without_content_and_real_material(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    empty = {"key": "lesson:jft-kaiwa-1", "material": {"title": "Memesan makanan", "level": "A1", "text": "", "examples": []}}
    r = client.post(ADMIN, json={**empty, "modes": ["quick"]})
    assert r.status_code == 202 and client.get(f"{ADMIN}/{r.json()[0]['id']}").json()["source"]["examples"]
    # Bacaan Question Bank sudah punya isi: AI tidak menambah apa pun
    p = ReadingPassage(owner_id=db.scalar(select(User.id)), title="新しい図書館", passage_text="駅前に新しい図書館ができました。" * 5, jlpt_level=3)
    db.add(p)
    db.flush()
    db.add(_question(Category.READING, "何ができましたか。", passage_id=p.id, question_order=1))
    db.commit()
    y = _scenes(client, f"passage:{p.id}")
    assert not _warned(y) and not y["source"]["examples"]
    assert not _video_script(client, f"passage:{p.id}")["maker"]["unsourced"]


def test_failed_fill_is_told(client, db, mock_ai, monkeypatch):  # noqa: F811
    from app.services import lesson_pattern
    from app.services.explainer_service import _err
    register_admin(client)
    key = _pattern(client)

    def down(*a, **k):
        raise _err(503, "ai_busy", "AI sedang penuh")
    monkeypatch.setattr(lesson_pattern, "suggest", down)
    r = client.post(ADMIN, json={"key": key, "modes": ["quick"]})
    x = client.get(f"{ADMIN}/{r.json()[0]['id']}").json()
    assert x["status"] == "failed" and x["error"] == "AI sedang penuh"
    v = client.post(f"{VIDEO}/draft", json={"key": key, "lang": "id"}).json()
    assert client.post(f"{VIDEO}/{v['id']}/write", json={}).json()["error"]["message"] == "AI sedang penuh"
