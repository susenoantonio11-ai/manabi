"""Video pembahasan: naskah dari materi + Question Bank, wajib disetujui admin, siswa hanya melihat yang approved."""
import uuid

import pytest

from app.ai.providers import get_provider
from app.core.config import get_settings
from app.models import GrammarPattern, LessonExplainer, Question, QuestionOption
from app.models.enums import AnswerOrigin, Category, ContentOrigin, SourceType
from app.services import explainer_service as svc
from app.services.explainer_frame import CLOSING, OPENING, body, framed
from tests.conftest import register, register_admin

ADMIN = "/api/v1/admin/explainers"
STUDENT = "/api/v1/study/explainers"


@pytest.fixture
def mock_ai(monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "mock")
    get_provider.cache_clear()
    yield
    get_provider.cache_clear()


def _seed(db, stem="日本へ ＿＿ ＿＿ ★ ＿＿ です。", key=3):
    g = GrammarPattern(pattern="～たい", reading="たい", meaning_id="ingin melakukan", meaning_en="want to do",
                       formation="Vます形 + たい", jlpt_level=5, origin=ContentOrigin.SOURCE,
                       examples=[{"ja": "日本へ行きたいです。", "id": "Saya ingin pergi ke Jepang.", "en": "I want to go to Japan."}],
                       similar=[{"pattern": "～ほしい", "difference_id": "untuk benda"}])
    q = Question(category=Category.GRAMMAR, stem_ja=stem, answer_origin=AnswerOrigin.USER_VERIFIED,
                 source_type=SourceType.SEED if hasattr(SourceType, "SEED") else list(SourceType)[0])
    q.options = [QuestionOption(position=i, text_ja=t, is_correct=i == key) for i, t in enumerate(["行き", "友だちと", "たい", "いっしょに"], 1)]
    g.questions = [q]
    db.add(g)
    db.commit()
    return str(g.id), q.id


def _generate(client, key, modes=("quick",), **extra):
    r = client.post(ADMIN, json={"key": key, "modes": list(modes), **extra})
    assert r.status_code == 202, r.text
    return [client.get(f"{ADMIN}/{x['id']}").json() for x in r.json()]


def test_flow_generate_review_approve_student(client, db, mock_ai):
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    rows = _generate(client, key, ("quick", "steps", "deep"))
    assert [x["mode"] for x in rows] == ["quick", "steps", "deep"]
    x = rows[0]
    assert x["status"] == "review" and not [i for i in x["issues"] if i["level"] == "error"], x
    assert x["source"]["questions"][0]["answer"] == 3 and x["source"]["questions"][0]["arrange"]["star"] == 3
    assert x["tokens_in"] > 0
    # Belum disetujui: siswa tidak melihat apa pun
    assert client.get(STUDENT, params={"key": key}).json() == []
    assert client.post(f"{ADMIN}/{x['id']}/approve").json()["status"] == "approved"
    register(client, email="siswa@example.com")
    client.post("/api/v1/auth/login", json={"email": "siswa@example.com", "password": "Password123"})
    got = client.get(STUDENT, params={"key": [key, "kanji:日"]}).json()
    assert [(g["mode"], g["key"]) for g in got] == [("quick", key)]
    assert "tokens_in" not in got[0] and "status" not in got[0]


def test_scene_audio_only_for_approved(client, db, mock_ai, monkeypatch):
    gid, _ = _seed(db)
    register_admin(client)
    x = _generate(client, f"grammar:{gid}")[0]
    asked = []
    monkeypatch.setattr(svc.speech, "render", lambda text, lang, voice, **kw: asked.append((text, lang, voice)) or b"mp3")
    url = f"{STUDENT}/{x['id']}/audio/0"
    assert client.get(url, params={"lang": "en"}).content == b"mp3"  # admin: pratinjau naskah
    assert asked == [(OPENING["ja"], "ja", "male")]  # opening tetap selalu Jepang
    client.get(f"{STUDENT}/{x['id']}/audio/1", params={"lang": "en"})
    assert asked[1] == (x["scenes"][0]["say"]["en"], "en", "male")
    register(client, email="siswa@example.com")
    login = {"email": "siswa@example.com", "password": "Password123"}
    client.post("/api/v1/auth/login", json=login)
    assert client.get(url).status_code == 404
    db.get(LessonExplainer, uuid.UUID(x["id"])).status = "approved"
    db.commit()
    assert client.get(url).headers["content-type"] == "audio/mpeg"
    assert client.get(f"{STUDENT}/{x['id']}/audio/99").status_code == 404

    def off(*a, **kw):
        raise svc.speech.tts.TTSUnavailable("mati")

    monkeypatch.setattr(svc.speech, "render", off)
    assert client.get(url).status_code == 503


def test_video_longer_than_ten_minutes_is_refused():
    s = svc._base("grammar", "～たい")
    say = {"id": "kata " * 200, "ja": "これは文です。", "en": "word " * 100}
    issues = lambda n: [i.message for i in svc.check(s, svc.clean_scenes([{"kind": "summary", "say": say}] * n)) if "10 menit" in i.message]  # noqa: E731
    assert issues(8) and not issues(5)


def test_learner_cannot_use_admin_api(client, db, mock_ai):
    gid, _ = _seed(db)
    register(client)
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    body = {"key": f"grammar:{gid}", "modes": ["quick"]}
    eid = uuid.uuid4()
    for r in (client.post(ADMIN, json=body), client.get(ADMIN), client.post(f"{ADMIN}/source", json=body),
              client.get(f"{ADMIN}/{eid}"), client.post(f"{ADMIN}/{eid}/approve"), client.delete(f"{ADMIN}/{eid}")):
        assert r.status_code == 403


def test_answer_must_match_question_bank(client, db, mock_ai):
    gid, qid = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    x = _generate(client, key)[0]
    scenes = [{k: v for k, v in s.items() if k != "say_tokens"} for s in x["scenes"]]
    wrong = [{**s, "focus_option": 1} if s["kind"] == "answer" else s for s in scenes]
    r = client.patch(f"{ADMIN}/{x['id']}", json={"scenes": wrong})
    assert any(i["level"] == "error" and "Question Bank" in i["message"] for i in r.json()["issues"])
    assert client.post(f"{ADMIN}/{x['id']}/approve").status_code == 409
    client.patch(f"{ADMIN}/{x['id']}", json={"scenes": scenes})
    assert client.post(f"{ADMIN}/{x['id']}/approve").status_code == 200
    assert len(client.get(STUDENT, params={"key": key}).json()) == 1
    # Kunci di Question Bank berubah: naskah lama tidak lagi tayang
    q = db.get(Question, qid)
    for o in q.options:
        o.is_correct = False
    db.flush()
    q.options[0].is_correct = True
    db.commit()
    assert client.get(STUDENT, params={"key": key}).json() == []
    assert client.get(f"{ADMIN}/{x['id']}").json()["stale"] is True


def test_edit_approved_stays_live_and_new_version_replaces(client, db, mock_ai):
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    a = _generate(client, key)[0]
    client.post(f"{ADMIN}/{a['id']}/approve")
    b = _generate(client, key)[0]  # versi baru menunggu, versi lama tetap tayang
    assert [x["id"] for x in client.get(STUDENT, params={"key": key}).json()] == [a["id"]]
    client.post(f"{ADMIN}/{b['id']}/approve")
    assert [x["id"] for x in client.get(STUDENT, params={"key": key}).json()] == [b["id"]]
    scenes = [{k: v for k, v in s.items() if k != "say_tokens"} for s in b["scenes"]]
    # Admin menyimpan narasi naskah tayang: tetap tayang, siswa langsung mendapat isi dan penanda versi baru
    before = client.get(f"{STUDENT}/version", params={"key": key}).json()["version"]
    scenes[0]["say"]["id"] = "Narasi baru dari guru."
    assert client.patch(f"{ADMIN}/{b['id']}", json={"scenes": scenes}).json()["status"] == "approved"
    assert client.get(STUDENT, params={"key": key}).json()[0]["scenes"][1]["say"]["id"] == "Narasi baru dari guru."
    assert client.get(f"{STUDENT}/version", params={"key": key}).json()["version"] != before
    # Perubahan yang salah ditolak, versi tayang tidak hilang
    scenes[0]["say"]["en"] = ""
    r = client.patch(f"{ADMIN}/{b['id']}", json={"scenes": scenes})
    assert r.status_code == 409 and "Adegan 1" in r.json()["error"]["message"]
    assert client.get(STUDENT, params={"key": key}).json()[0]["scenes"][1]["say"]["en"]
    r = client.post(f"{ADMIN}/{b['id']}/reject", json={"note": "perbaiki contoh"})
    assert r.json()["status"] == "rejected" and r.json()["review_note"] == "perbaiki contoh"
    assert client.get(STUDENT, params={"key": key}).json() == []


def test_student_gets_last_approved_mode_first(client, db, mock_ai):
    """Siswa tidak memilih mode (docs/64): naskah yang terakhir disetujui atau disimpan admin diputar."""
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    quick, deep = _generate(client, key, ("quick", "deep"))
    live = lambda: [x["mode"] for x in client.get(STUDENT, params={"key": key}).json()]  # noqa: E731
    client.post(f"{ADMIN}/{deep['id']}/approve")
    client.post(f"{ADMIN}/{quick['id']}/approve")
    assert live() == ["quick", "deep"]
    scenes = [{k: v for k, v in s.items() if k != "say_tokens"} for s in deep["scenes"]]
    scenes[0]["say"]["id"] = "Narasi mendalam yang baru."
    assert client.patch(f"{ADMIN}/{deep['id']}", json={"scenes": scenes}).status_code == 200
    assert live() == ["deep", "quick"]


def test_draft_edit_waits_for_approval_unless_published(client, db, mock_ai):
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    x = _generate(client, key)[0]
    scenes = [{k: v for k, v in s.items() if k != "say_tokens"} for s in x["scenes"]]
    assert client.patch(f"{ADMIN}/{x['id']}", json={"scenes": scenes}).json()["status"] == "review"
    assert client.get(STUDENT, params={"key": key}).json() == []
    assert client.patch(f"{ADMIN}/{x['id']}", json={"scenes": scenes, "publish": True}).json()["status"] == "approved"
    assert len(client.get(STUDENT, params={"key": key}).json()) == 1


def test_fixed_opening_and_closing_always_there_once(client, db, mock_ai):
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    x = _generate(client, key)[0]
    assert "opening" not in [s["kind"] for s in x["scenes"]] and x["opening"]["say"]["ja"] == OPENING["ja"]
    scenes = [{k: v for k, v in s.items() if k != "say_tokens"} for s in x["scenes"]]
    scenes[-1]["say"]["id"] = ("Pola ini formal. 皆さん、今日の授業はここまでです。 今日も最後までよく頑張りましたね！ "
                               "それでは、また次の授業で会いましょう！ 今日もありがとうございました。お疲れ様でした！")
    client.patch(f"{ADMIN}/{x['id']}", json={"scenes": scenes, "publish": True})
    got = client.get(STUDENT, params={"key": key}).json()[0]["scenes"]
    assert [got[0]["kind"], got[-1]["kind"]] == ["opening", "closing"] and len(got) == len(scenes) + 2
    assert got[-1]["say"]["ja"] == CLOSING["ja"] and got[-2]["say"]["id"] == "Pola ini formal."
    # Tidak bisa dikirim lewat editor
    assert client.patch(f"{ADMIN}/{x['id']}", json={"scenes": [{**scenes[0], "kind": "opening"}]}).status_code == 422


def test_frame_keeps_ordinary_sentences():
    s = [{"kind": "example", "say": {"id": "Contoh 「ありがとうございました」 dipakai.", "ja": "「お疲れ様でした」は敬語です。", "en": "Hi is a greeting."}}]
    assert body(s) == s


def test_audio_progress_counts_stored_lines(monkeypatch):
    scenes = framed([{"kind": "intro", "say": {"id": "a", "ja": "あ", "en": "b"}}])
    monkeypatch.setattr(get_settings(), "tts_url", "http://tts")
    monkeypatch.setattr(get_settings(), "tts_multi_url", "http://multi")
    monkeypatch.setattr(svc.speech, "exists", lambda t, lang, voice="male": lang == "ja")
    assert {k: v for k, v in svc.speech.progress(scenes).items() if k != "working"} == {"ready": 3, "total": 5}


def test_question_lesson_and_missing_material(client, db, mock_ai):
    _, qid = _seed(db)
    register_admin(client)
    x = _generate(client, f"question:{qid}")[0]
    assert x["status"] == "review" and x["source"]["kind"] == "question" and x["source"]["heading"] == "～たい"
    assert client.post(ADMIN, json={"key": "lesson:g1", "modes": ["quick"]}).status_code == 422
    m = {"title": "あ – こ", "text": "あさ", "examples": [{"ja": "あさ", "id": "pagi", "en": "morning"}]}
    assert _generate(client, "lesson:g1", material=m)[0]["status"] == "review"
    assert client.post(ADMIN, json={"key": "kanji:龘", "modes": ["quick"]}).status_code == 404
    assert client.post(ADMIN, json={"key": "bebas:1", "modes": ["quick"]}).status_code == 422


def test_question_without_key_is_refused(client, db, mock_ai):
    _, qid = _seed(db, key=0)
    register_admin(client)
    r = client.post(ADMIN, json={"key": f"question:{qid}", "modes": ["quick"]})
    assert r.status_code == 409 and r.json()["error"]["code"] == "answer_missing"


def test_ai_off_is_honest(client, db, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    gid, _ = _seed(db)
    register_admin(client)
    r = client.post(ADMIN, json={"key": f"grammar:{gid}", "modes": ["quick"]})
    assert r.status_code == 503 and db.query(LessonExplainer).count() == 0
    get_provider.cache_clear()


def test_checks_invented_sentence_and_em_dash():
    s = svc._base("grammar", "～たい")
    s["examples"] = [{"ja": "日本へ行きたいです。", "tokens": [], "id": "", "en": ""}]
    say = {"id": "Lihat 昨日新しい車を買いましたよ — bagus", "ja": "見てください。", "en": "Look."}
    scenes = svc.clean_scenes([{"kind": "example", "ref": 1, "say": say}, {"kind": "example", "ref": 2, "say": say}])
    assert "—" not in scenes[0]["say"]["id"]
    issues = svc.check(s, scenes)
    assert any(i.level == "warn" and "tidak ada di materi" in i.message for i in issues)
    assert any(i.level == "error" and i.scene == 2 for i in issues)


@pytest.mark.parametrize("stem,star", [("私は ＿＿ ★ ＿＿ ＿＿ です。", 2), ("私は　＿＿＿　＿＿＿　＿★＿　＿＿＿　です。", 3),
                                       ("私は（　）です。", None), ("私は ＿＿ です。", None)])
def test_arrange_detection(stem, star):
    a = svc._arrange(stem, 4)
    assert (a["star"] if a else None) == star


def test_checks_flag_poor_writing(client, db, mock_ai):
    gid, _ = _seed(db)
    s = svc.build_source(db, register_admin_user(client, db), f"grammar:{gid}")

    def scene(kind, id_, ja="今日は文法を勉強します。", en="Let us study.", **kw):
        return {"kind": kind, "ref": None, "focus_option": None, "order": [], "points": [], "say": {"id": id_, "ja": ja, "en": en}, **kw}
    pts = [{"id": "Menegaskan keinginan pembicara sendiri", "ja": "話す人の希望です", "en": "the speaker's wish"}]
    msgs = [(i.scene, i.message) for i in svc.check(s, [
        scene("intro", "Halo", ja="こんにちは。きょうは ぶんぽうを べんきょう します", en="This is is a pattern"),
        scene("points", "Pola ini menegaskan keinginan pembicara sendiri", points=pts),
        scene("points", "Sekali lagi menegaskan keinginan pembicara sendiri", points=pts),
        scene("summary", "Selesai", ja="formalな表現です。")])]
    assert (1, "Ucapan Jepang ditulis serba hiragana atau memakai spasi antar kata") in msgs
    assert (1, "Kata ganda di ucapan Inggris: is is") in msgs
    assert (3, "Isinya hampir sama dengan adegan 2") in msgs
    assert (None, "Materi ini punya soal, tetapi naskah tidak membahasnya") in msgs
    assert (4, "Kata asing di ucapan Jepang: formal") in msgs
    # Butir papan yang berbeda dari ucapannya disebut per bahasa (docs/217)
    assert [m[1].split(":")[0] for m in msgs if m[0] == 2] == ["Tertulis di papan tetapi belum diucapkan (Jepang)", "Tertulis di papan tetapi belum diucapkan (Inggris)"]


def register_admin_user(client, db):
    from app.models import User
    from app.models.enums import UserRole
    register_admin(client)
    return db.query(User).filter(User.role == UserRole.ADMIN).first()


def test_failed_ai_retries_keeps_old_draft_and_counts_tokens(client, db, mock_ai, monkeypatch):
    from app.ai.providers.base import LLMProviderError
    gid, _ = _seed(db)
    key = f"grammar:{gid}"
    register_admin(client)
    old = _generate(client, key)[0]
    prov = get_provider()
    real, calls = prov.generate_structured, []

    def broken(**kw):
        calls.append(kw["user_content"])
        if len(calls) != 4:
            raise LLMProviderError("terlalu panjang", code="ai_too_long", details={"usage": [100, 16000]})
        return real(**kw)
    monkeypatch.setattr(prov, "generate_structured", broken, raising=False)
    # Dua kali terpotong: gagal, token tercatat, draf lama tetap bisa ditinjau
    x = _generate(client, key)[0]
    assert x["status"] == "failed" and "terpotong" in x["error"]
    assert (x["tokens_in"], x["tokens_out"]) == (200, 32000)
    assert client.get(f"{ADMIN}/{old['id']}").json()["status"] == "review"
    # Percobaan kedua berhasil: draf lama baru diarsipkan
    y = _generate(client, key)[0]
    assert y["status"] == "review" and y["tokens_out"] >= 16000 and len(calls) == 4 and "terpotong" in calls[3]
    assert [i["id"] for i in client.get(ADMIN, params={"key": key}).json()] == [y["id"]]
