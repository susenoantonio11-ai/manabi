"""Materi contoh untuk tamu (docs/166): dua materi pertama per level terbuka, sisanya dan semua fitur lain tetap terkunci di server."""
import json
import re
import uuid
from pathlib import Path

import pytest
from fastapi.routing import APIRoute
from sqlalchemy import select

from app.api.deps import get_viewer
from app.main import app
from app.models import ExplainerSubtitle, ExplainerVideo, GrammarPattern, LessonExplainer, User, Vocabulary, VocabSet
from app.services import free_lessons, subtitles
from tests.conftest import register

A = "/api/v1"


@pytest.fixture(autouse=True)
def _fresh():
    free_lessons.forget()
    yield
    free_lessons.forget()


def _routes(router):
    """Semua route, juga yang berada di dalam router yang dipasang."""
    for r in router.routes:
        if isinstance(r, APIRoute):
            yield r
        elif inner := getattr(r, "original_router", None):
            yield from _routes(inner)


def _patterns(db, n=4, level=4, category="理由"):
    rows = [GrammarPattern(pattern=f"〜{category}{i}", normalized=f"{category}{i}", reading=f"か{i}", meaning_id=f"arti {i}", meaning_en=f"m{i}", formation=f"V + 形{i}",
                           jlpt_level=level, category=category, origin="source", examples=[{"ja": f"例{i}です。", "id": "contoh", "en": "ex"}],
                           sources=[{"filename": "rahasia.pdf", "page": 3}]) for i in range(n)]
    db.add_all(rows)
    db.commit()
    return rows


def _words(db, n=4, level=5):
    s = VocabSet(level=level, number=1, title="Set 1")
    db.add(s)
    db.flush()
    rows = [Vocabulary(lemma=f"語{i}", reading=f"ご{i}", meanings_en=[f"word {i}"], jlpt_level=level, set_id=s.id, position=i + 1, origin="source") for i in range(n)]
    db.add_all(rows)
    db.commit()
    return s, rows


def _script(db, key):
    x = LessonExplainer(target_key=key, title="Naskah", mode="quick", status="approved", prompt_version="t", source={"kind": "lesson", "title": "x"}, source_hash="h", scenes=[])
    db.add(x)
    db.commit()
    return x


def test_only_first_two_per_level(client, db):
    n4, n3 = _patterns(db), _patterns(db, level=3, category="条件")
    free = client.get(f"{A}/study/explainers/free").json()
    assert [f"grammar:{g.id}" in free for g in n4 + n3] == [True, True, False, False] * 2
    assert client.get(f"{A}/grammar/{n4[1].id}").json()["formation"] == "V + 形1"
    r = client.get(f"{A}/grammar/{n4[2].id}")
    assert (r.status_code, r.json()["error"]["code"]) == (403, "lesson_locked")


def test_guest_list_has_names_but_no_personal_data_or_sources(client, db):
    rows = _patterns(db)
    items = client.get(f"{A}/grammar?level=4").json()
    assert [x["pattern"] for x in items] == [g.pattern for g in rows]
    assert "formation" not in items[3] and items[0]["state"]["status"] == "new"
    assert client.get(f"{A}/grammar/{rows[0].id}").json()["sources"] == []


def test_words_locked_ones_have_no_example(client, db):
    s, rows = _words(db)
    assert len(client.get(f"{A}/vocab/sets/{s.id}/words").json()["items"]) == 4
    assert client.get(f"{A}/vocab/words/{rows[0].id}").status_code == 200
    assert client.get(f"{A}/vocab/words/{rows[2].id}").status_code == 403


def test_explainers_need_a_free_key(client, db):
    rows = _patterns(db)
    ok, no = f"grammar:{rows[0].id}", f"grammar:{rows[3].id}"
    shut = _script(db, no)
    _script(db, ok)
    for path in ("", "/version", "/videos", "/boards", "/tips"):
        assert client.get(f"{A}/study/explainers{path}", params={"key": ok}).status_code == 200, path
        assert client.get(f"{A}/study/explainers{path}", params={"key": no}).status_code == 403, path
        # Kunci terbuka tidak boleh membawa kunci terkunci ikut terbaca
        assert no not in client.get(f"{A}/study/explainers{path}", params={"key": [ok, no]}).text, path
    assert client.get(f"{A}/study/explainers/{shut.id}/audio/0").status_code in (403, 404)
    assert client.post(f"{A}/study/explainers/{shut.id}/subtitles", json={"lang": "vi"}).status_code in (403, 404)


def test_watchable_lists_only_free_ones(client, db):
    rows = _patterns(db)
    for g in rows:
        _script(db, f"grammar:{g.id}")
    assert set(client.get(f"{A}/study/explainers/watchable?kind=grammar").json()["boards"]) == {f"grammar:{g.id}" for g in rows[:2]}


def test_everything_else_stays_closed(client, db):
    rows = _patterns(db)
    g = rows[0].id
    closed = [("get", "/questions"), ("get", "/study/notes?course=grammar"), ("get", "/study/notebook"), ("get", "/study/notebook/one?key=a"), ("get", "/practice/class-history?category=grammar"),
              ("put", f"/grammar/{g}/state"), ("delete", f"/grammar/{g}"), ("patch", f"/grammar/{g}"), ("get", "/grammar/facets"), ("post", "/study/explain"),
              ("post", "/study/tts"), ("post", "/ai/tutor/messages"), ("get", "/vocab/my"), ("get", "/vocab/progress"), ("get", "/kanji-library/export"),
              ("get", "/study/explainers/lessons"), ("get", "/learning-materials/catalog?level=5"), ("get", "/study/dictionary?q=a"),
              ("post", "/kanji-library/kanji/日/origin/translate"), ("get", "/my-learning"), ("get", "/admin/explainers"), ("get", "/admin/explainer-videos")]
    for method, path in closed:
        r = client.request(method, f"{A}{path}", **({"json": {}} if method in ("post", "put", "patch") else {}))
        assert r.status_code in (401, 403), (path, r.status_code)


def test_guest_endpoints_are_a_fixed_list():
    """Endpoint baru yang dibuka untuk tamu harus ditambahkan di sini dengan sadar, bersama pemeriksaan materinya."""
    def uses(dep):
        return dep.call is get_viewer or any(uses(d) for d in dep.dependencies)

    got = {(m, r.path.removeprefix(A)) for r in _routes(app) for m in r.methods if uses(r.dependant)}
    e = "/study/explainers"
    assert got == {("GET", e), ("GET", f"{e}/version"), ("GET", f"{e}/watchable"), ("GET", f"{e}/boards"), ("GET", f"{e}/tips"),
                   ("GET", f"{e}/{{eid}}/audio/{{scene}}"), ("POST", f"{e}/{{eid}}/subtitles"),
                   ("GET", f"{e}/videos"), ("GET", f"{e}/videos/{{vid}}/url"), ("GET", f"{e}/videos/{{vid}}/file"), ("POST", f"{e}/videos/{{vid}}/subtitles"),
                   ("POST", f"{e}/videos/{{vid}}/dub"), ("GET", f"{e}/videos/{{vid}}/dub/{{digest}}"),
                   ("GET", "/grammar"), ("GET", "/grammar/{gid}"), ("GET", "/vocab/overview"), ("GET", "/vocab/sets"), ("GET", "/vocab/sets/{set_id}/words"),
                   ("GET", "/vocab/words/{vocabulary_id}"), ("GET", "/kanji-library/modules"), ("GET", "/kanji-library/modules/{number}"),
                   ("GET", "/kanji-library/kanji/{char}"), ("GET", "/kanji-library/kanji/{char}/origin"), ("POST", "/study/reader"), ("GET", "/study/tts/status"),
                   ("POST", "/study/meanings")}  # hanya arti yang sudah tersimpan


def test_reader_without_ai_for_guests(client, db):
    assert client.post(f"{A}/study/reader", json={"text": "日本語です。"}).status_code == 200
    assert client.post(f"{A}/study/reader", json={"text": "日本語です。", "translate": True}).status_code == 403
    assert client.post(f"{A}/study/reader", json={"text": "あ" * 1001}).status_code == 403


def test_account_without_program_is_a_guest_and_keeps_no_state(client, db, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "student_portal_gate", True)
    rows = _patterns(db)
    register(client)
    assert client.get(f"{A}/grammar/{rows[0].id}").status_code == 200
    assert client.get(f"{A}/grammar/{rows[3].id}").status_code == 403
    assert db.scalar(select(User).where(User.id == free_lessons.GUEST_ID)) is None


def test_expired_session_is_refreshed_not_treated_as_guest(client, db):
    _patterns(db)
    client.cookies.set("jlpt_session", "1")
    assert client.get(f"{A}/grammar?level=4").status_code == 401
    assert client.get(f"{A}/grammar?level=4", headers={"x-manabi-guest": "1"}).status_code == 200


def test_guest_subtitles_never_call_ai(client, db, monkeypatch):
    monkeypatch.setattr(subtitles, "_translate", lambda *a, **k: pytest.fail("AI dipanggil untuk tamu"))
    rows = _patterns(db)
    v = ExplainerVideo(target_key=f"grammar:{rows[0].id}", title="V", lang="id", status="approved", video_key="v.mp4", storage_backend="local",
                       source={"kind": "lesson", "title": "x"}, source_hash="h", filename="v.mp4", size_bytes=1, mime_type="video/mp4", scenes=[], captions=[{"start": 0, "end": 1, "text": "Halo semua"}, {"start": 1, "end": 2, "text": "Kalimat kedua"}])
    db.add(v)
    db.commit()
    url = f"{A}/study/explainers/videos/{v.id}"
    assert client.post(f"{url}/subtitles", json={"lang": "vi"}).status_code == 409
    assert client.post(f"{url}/dub", json={"lang": "vi"}).status_code == 409
    db.add(ExplainerSubtitle(video_id=v.id, lang="vi", version=subtitles.SUBTITLE_PROMPT_VERSION, lines={"Halo semua": "Xin chào"}))
    db.commit()
    got = client.post(f"{url}/subtitles", json={"lang": "vi"}).json()
    assert got["state"] == "ready" and [x["text"] for x in got["lines"]] == ["Xin chào"]


def test_lesson_ids_match_the_frontend():
    """Urutan pelajaran yang isinya ada di frontend dibaca langsung dari sumbernya."""
    src = Path(__file__).parents[2] / "frontend/src/components/choukai/choukai-master-data.ts"
    text = src.read_text()
    ids = json.loads(re.search(r"TALK_IDS = (\[.*?\])", text)[1])
    level = {i: int(re.search(rf'id: "{i}",\s*level: (\d)', text)[1]) for i in ids}
    assert free_lessons.LESSONS["choukai"] == [[i for i in ids if level[i] == lv] for lv in free_lessons.LEVELS]
    assert all(k.startswith("lesson:") for k in free_lessons._lessons())
    assert uuid.UUID(int=0) == free_lessons.GUEST_ID
