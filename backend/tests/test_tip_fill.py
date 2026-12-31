"""コツ diisi otomatis sebagai draf untuk pola yang pembahasannya sudah disetujui (docs/153)."""
from sqlalchemy import select

from app.core.config import get_settings
from app.models import AuditLog, GrammarPattern, LessonExplainer, PatternTip
from app.services import pattern_tips, tip_fill
from tests.conftest import register, register_admin
from tests.test_pattern_tips import URL, _g, _no_seed, _ok, _tips, mock_ai  # noqa: F401

JFT = "lesson:jft-grammar-a2-1"
SOURCE = {"title": "～ています", "meaning": {"id": "sedang", "en": ""}, "formation": None, "text": "Kegiatan yang sedang berlangsung.",
          "examples": [{"ja": "今、食べています。", "id": "Sekarang sedang makan.", "tokens": []}], "questions": []}


def _live(db, *keys, status="approved"):
    for k in keys:
        db.add(LessonExplainer(target_key=k, mode="quick", title=k[-20:], source=SOURCE, source_hash="x", scenes=[], status=status, prompt_version="t"))
    db.commit()


def _drain(db, most=50):
    n = 0
    while n < most and tip_fill.step(db):
        n += 1
    return n


def _begin(client, stage):
    return _ok(client.put(f"{URL}/auto", json={"on": True, "stage": stage}))["auto"]


def _auto(client):
    return _ok(client.get(URL))["auto"]


def _status(db):
    db.expire_all()
    return {p.target_key: p.status for p in db.scalars(select(PatternTip))}


def test_approved_patterns_get_drafts_students_wait(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    _begin(client, 0)
    keys = [_g(db, f"～てもいい{i}") for i in range(5)]
    draft, bare, thin = _g(db, "～わけだ"), _g(db, "～はずだ"), _g(db, "～ばかり", formation="", examples=[])
    _live(db, *keys, thin, JFT)
    _live(db, draft, status="review")
    assert client.put(f"{URL}/one", json={"key": keys[0], "content": {"id": "Tulisan guru."}}).status_code == 200
    a = _auto(client)
    assert (a["on"], a["total"], a["todo"], a["self_only"], a["used"]) == (True, 7, 5, 1, 0)
    assert _drain(db) == 2      # dua kelompok
    rows = _status(db)
    assert set(rows) == {*keys, JFT} and set(rows.values()) == {"ready"} and bare not in rows
    assert db.get(PatternTip, keys[0]).content["id"] == "Tulisan guru."
    assert all(db.get(PatternTip, k).review["state"] in ("match", "differ") for k in [*keys[1:], JFT])
    assert _tips(client, *keys, JFT) == []
    a = _auto(client)
    assert (a["todo"], a["self_only"], a["used"], a["error"]) == (0, 1, 2, None)
    # Disetujui sekaligus dengan satu tombol
    good = _ok(client.get(f"{URL}/drafts"))["good"]
    assert len(good) >= 4 and _ok(client.post(f"{URL}/approve", json={"keys": good}))["approved"] == len(good)
    assert len(_tips(client, *good)) == len(good) and _drain(db) == 0


def test_discarded_and_withdrawn_are_not_written_again(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    _begin(client, 0)
    a, b = _g(db, "～てもいい"), _g(db, "～てはいけない")
    _live(db, a, b)
    assert _drain(db) == 1
    client.post(f"{URL}/approve", json={"keys": [b]})
    for k in (a, b):
        assert client.delete(f"{URL}/one", params={"key": k}).status_code == 204
    assert _drain(db) == 0 and _status(db) == {} and _auto(client)["self_only"] == 2


def test_stop_limit_and_ai_off(client, db, mock_ai, monkeypatch):  # noqa: F811
    register(client, email="s@example.com")
    assert client.put(f"{URL}/auto", json={"on": True}).status_code == 403
    register_admin(client)
    _begin(client, 0)
    _live(db, *[_g(db, f"～てもいい{i}") for i in range(9)])
    assert _ok(client.put(f"{URL}/auto", json={"on": False}))["auto"]["on"] is False and _drain(db) == 0
    monkeypatch.setattr(get_settings(), "tip_fill_daily_limit", 2)
    assert _ok(client.put(f"{URL}/auto", json={"on": True}))["auto"]["on"] is True
    assert _drain(db) == 2 and _auto(client)["todo"] == 1
    monkeypatch.setattr(get_settings(), "tip_fill_daily_limit", 20)
    monkeypatch.setattr(get_settings(), "ai_provider", "none")
    assert _drain(db) == 0


def test_quota_pauses_and_bad_material_is_skipped(client, db, mock_ai, monkeypatch):  # noqa: F811
    register_admin(client)
    _begin(client, 0)
    real, bad = pattern_tips._write, _g(db, "～まずい")
    fine = [_g(db, f"～てもいい{i}") for i in range(3)]
    _live(db, bad, *fine)

    def full(*a, **k):
        raise pattern_tips._err(429, "ai_rate_limited", "Jatah AI habis.")
    monkeypatch.setattr(pattern_tips, "_write", full)
    assert _drain(db) == 1
    a = _auto(client)
    assert a["paused_until"] and a["error"] == "Jatah AI habis." and a["todo"] == 4 and _status(db) == {}

    def one_bad(db_, user, sources, note=""):
        if any(getattr(s, "pattern", "") == "～まずい" for s in sources):
            raise RuntimeError("x")
        return real(db_, user, sources, note)
    monkeypatch.setattr(pattern_tips, "_write", one_bad)
    client.put(f"{URL}/auto", json={"on": True})        # melanjutkan sekarang
    _drain(db)
    assert set(_status(db)) == set(fine)
    a = _auto(client)
    assert (a["todo"], a["self_only"], a["paused_until"]) == (0, 1, None)
    assert db.scalar(select(AuditLog.id).where(AuditLog.action == tip_fill.TRIED, AuditLog.meta["code"].astext == "internal"))


def test_ai_says_material_is_not_enough(client, db, mock_ai, monkeypatch):  # noqa: F811
    register_admin(client)
    _begin(client, 0)
    k = _g(db, "～てもいい")
    _live(db, k)
    real = pattern_tips._write
    monkeypatch.setattr(pattern_tips, "_write", lambda *a, **kw: ([None], "m"))
    assert _drain(db) == 1 and _status(db) == {k: "failed"} and _auto(client)["self_only"] == 1
    monkeypatch.setattr(pattern_tips, "_write", real)
    db.get(GrammarPattern, pattern_tips._uid(k)).usage_notes = "Dipakai untuk memberi izin."      # materinya dilengkapi
    db.commit()
    assert _drain(db) == 1 and _status(db) == {k: "ready"}


def test_written_in_stages_then_waits(client, db, mock_ai):  # noqa: F811
    register_admin(client)
    _live(db, *[_g(db, f"～てもいい{i}") for i in range(13)])
    a = _auto(client)       # belum memilih: tidak ada yang ditulis
    assert (a["on"], a["stage"], a["left"], a["todo"]) == (True, None, 0, 13) and _drain(db) == 0
    assert _begin(client, 5)["left"] == 5
    assert _drain(db) == 2 and len(_status(db)) == 5       # 4 lalu 1
    a = _auto(client)
    assert (a["stage"], a["left"], a["todo"]) == (5, 0, 8)
    client.put(f"{URL}/auto", json={"on": True})            # sakelar saja tidak memulai tahap baru
    assert _drain(db) == 0
    assert _begin(client, 5)["left"] == 5 and _drain(db) == 2 and len(_status(db)) == 10
    assert _begin(client, 25)["left"] == 3 and _drain(db) == 1 and len(_status(db)) == 13
    assert client.put(f"{URL}/auto", json={"on": True, "stage": 101}).status_code == 422


def test_next_stage_does_not_retry_failed_patterns(client, db, mock_ai, monkeypatch):  # noqa: F811
    register_admin(client)
    _live(db, _g(db, "～まずい"))
    monkeypatch.setattr(pattern_tips, "_write", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("x")))
    _begin(client, 5)
    assert _drain(db) == 2 and _auto(client)["self_only"] == 1      # gagal tidak memakai jatah tahap, tetapi hanya dicoba dua kali
    _begin(client, 5)
    assert _drain(db) == 0
