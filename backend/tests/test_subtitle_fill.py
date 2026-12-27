"""Subtitle 12 bahasa dilengkapi untuk semua pembahasan yang tayang (docs/152)."""
import sqlalchemy as sa

from app.ai.providers import get_provider
from app.ai.subtitles import Subtitles
from app.core.config import get_settings
from app.models import AuditLog, ExplainerSubtitle
from app.services import subtitle_fill, subtitles
from tests.conftest import register, register_admin
from tests.test_explainers import _generate, _seed, mock_ai  # noqa: F401
from tests.test_subtitles import SAID, VIDEO, _calls, _video

URL = "/api/v1/admin/subtitles"


def _on(client, on=True):
    r = client.put(URL, json={"on": on})
    assert r.status_code == 200
    return r.json()


def _drain(db, most=200):
    n = 0
    while n < most and subtitle_fill.step(db):
        n += 1
    return n


def test_nothing_runs_before_admin_turns_it_on(client, db, mock_ai, monkeypatch):  # noqa: F811
    calls = _calls(monkeypatch)
    _video(db)
    register(client, email="s@example.com")
    assert client.get(URL).status_code == 403 and client.put(URL, json={"on": True}).status_code == 403
    register_admin(client)
    o = client.get(URL).json()
    assert (o["on"], o["items"], o["calls"], len(o["langs"])) == (False, 1, 12, 12)
    assert o["gaps"][0]["title"] == "～てもいいですか" and len(o["gaps"][0]["langs"]) == 12
    assert not subtitle_fill.step(db) and not calls


def test_live_video_gets_every_language_and_students_do_not_wait(client, db, mock_ai, monkeypatch):  # noqa: F811
    calls = _calls(monkeypatch)
    x = _video(db)
    register_admin(client)
    _on(client)
    assert _drain(db) == 12 == len(calls)
    o = client.get(URL).json()
    assert o["calls"] == 0 and o["gaps"] == [] and o["used"] == 12 and all(c["done"] == c["total"] == 1 for c in o["langs"])
    register(client, email="s@example.com")
    r = client.post(f"{VIDEO}/{x.id}/subtitles", json={"lang": "my"}).json()
    assert r["state"] == "ready" and [i["source"] for i in r["lines"]] == SAID and len(calls) == 12
    # Ucapan yang diubah admin dilengkapi lagi, hanya kalimat itu
    x.captions = [{**x.captions[0], "text": "Halo, mari belajar."}, *x.captions[1:]]
    db.commit()
    assert _drain(db) == 12 and SAID[2] not in calls[-1].split("<lines>")[1]


def test_hidden_video_is_left_alone(client, db, mock_ai):  # noqa: F811
    _video(db, status="review")
    register_admin(client)
    assert _on(client)["items"] == 0 and not subtitle_fill.step(db)


def test_line_skipped_by_ai_is_asked_again(client, db, mock_ai):  # noqa: F811
    x = _video(db)
    db.add(ExplainerSubtitle(video_id=x.id, lang="vi", version=subtitles.SUBTITLE_PROMPT_VERSION, lines={SAID[0]: "a", SAID[1]: "", SAID[2]: "c"}))
    db.commit()
    register_admin(client)
    assert "vi" in _on(client)["gaps"][0]["langs"]
    _drain(db)
    db.expire_all()
    row = db.scalar(sa.select(ExplainerSubtitle).filter_by(lang="vi"))
    assert row.lines[SAID[0]] == "a" and "Vietnam" in row.lines[SAID[1]]


def test_narrated_board_fills_the_nine_languages_it_lacks(client, db, mock_ai):  # noqa: F811
    gid, _ = _seed(db)
    register_admin(client)
    e = _generate(client, f"grammar:{gid}")[0]
    client.post(f"/api/v1/admin/explainers/{e['id']}/approve")
    o = _on(client)
    assert o["gaps"][0]["kind"] == "script" and not {"id", "ja", "en"} & set(o["gaps"][0]["langs"]) and len(o["gaps"][0]["langs"]) == 9
    _drain(db)
    assert client.get(URL).json()["gaps"] == []


def test_daily_limit_stops_it(client, db, mock_ai, monkeypatch):  # noqa: F811
    monkeypatch.setattr(get_settings(), "subtitle_fill_daily_limit", 3)
    _video(db)
    register_admin(client)
    _on(client)
    assert _drain(db) == 3
    o = client.get(URL).json()
    assert (o["used"], o["limit"], o["calls"]) == (3, 3, 9)


def test_quota_pauses_everything_until_admin_continues(client, db, mock_ai, monkeypatch):  # noqa: F811
    real = subtitles._call

    def full(*a, **kw):
        raise subtitles._err(429, "ai_rate_limited", "Jatah AI habis.")
    monkeypatch.setattr(subtitles, "_call", full)
    _video(db)
    register_admin(client)
    _on(client)
    assert _drain(db) == 1
    o = client.get(URL).json()
    assert o["paused_until"] and o["error"] == "Jatah AI habis."
    monkeypatch.setattr(subtitles, "_call", real)
    assert not subtitle_fill.step(db)
    assert _on(client)["paused_until"] is None and _drain(db) == 12


def test_bad_answer_does_not_block_other_languages(client, db, mock_ai, monkeypatch):  # noqa: F811
    real = subtitles._call
    monkeypatch.setattr(subtitles, "_call", lambda *a, **kw: (Subtitles(lines=[]), None) if "Khmer" in kw["content"] else real(*a, **kw))
    _video(db)
    register_admin(client)
    _on(client)
    assert _drain(db) == 13  # 11 bahasa, Khmer dicoba dua kali lalu dilewati
    o = client.get(URL).json()
    assert o["gaps"][0]["langs"] == ["km"] and o["error"] and o["paused_until"] is None
    assert db.scalar(sa.select(sa.func.count()).select_from(AuditLog).where(AuditLog.action == subtitle_fill.TRIED)) == 13


def test_ai_off(client, db, monkeypatch):
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    get_provider.cache_clear()
    _video(db)
    register_admin(client)
    assert _on(client)["ai"] is False and not subtitle_fill.step(db)
    get_provider.cache_clear()
