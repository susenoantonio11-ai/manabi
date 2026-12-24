"""Naskah acuan ucapan video Sensei (docs/104): naskah asli menjadi teks ucapan, pengenal suara hanya memberi waktunya."""
from types import SimpleNamespace

import pytest

from app.models import ExplainerVideo, User
from app.services import heygen, spoken_script, video_board
from tests.conftest import register, register_admin

ADMIN = "/api/v1/admin/explainer-videos"
STUDENT = "/api/v1/study/explainers/videos"
# Hasil dengar mesin yang nyata dari video ～たばかりだ (24 Des 2026), dengan salah dengarnya
HEARD = [
    (0.0, 5.2, "皆さん、こんにちは。マナビ先生です。今日も一緒に勉強していきましょう。"), (5.7, 8.8, "Teman mengajak makan, padahal kamu masih kenyeng."),
    (9.2, 14.5, "Nah, disini lah, ta bakar tidak berguna. Artinya, baru saja."), (14.9, 16.4, "さっき食べたばかりです。"), (16.8, 18.6, "Saya baru saja makan."),
    (19.0, 21.0, "Perhatikan kata kerjanya."), (21.7, 25.0, "Pakai bentuk ta, lalu tambah bakari."), (25.8, 28.2, "食べます、じゃり、食べた、"),
    (28.6, 30.8, "買います、じゃり、買った、"), (31.2, 33.2, "来ます、じゃり、来た。"), (33.7, 34.6, "Kapan dipakai?"), (34.8, 37.8, "Saat sesuatu masih terasa baru bagi pembicara,"),
    (49.4, 50.3, "素晴らしい答えです。"), (50.5, 52.4, "HP ini baru saja dibeli."), (54.7, 56.8, "このスマホは買ったばかりです。"), (57.0, 59.0, "Sebelum kata benda, tambah no."),
]
SEGMENTS = [{"start": a, "end": b, "text": t} for a, b, t in HEARD]
SAID = ["皆さん、こんにちは！", "まなび先生です。", "今日も一緒に勉強していきましょう。", "Teman mengajak makan, padahal kamu masih kenyang.", 'Nah, di sinilah たばかりだ berguna, artinya "baru saja".',
        "さっき食べたばかりです。", "Saya baru saja makan.", "Perhatikan kata kerjanya!", "Pakai bentuk た, lalu tambah ばかり.", "食べます jadi 食べた.", "買います jadi 買った.", "来ます jadi 来た.",
        "Kapan dipakai?", "Saat sesuatu masih terasa baru bagi pembicara.", "Coba jawab!", "HP ini baru saja dibeli.", "このスマホは、買ったばかりです！", "Sebelum kata benda, tambah の."]
# Ditulis seperti di HeyGen: tag nada diulang sesudah koma, jeda di dalam naskah
RAW = "[warm] " + " ".join(SAID).replace(", ", ", [happy] ").replace("Kapan dipakai?", '<break time="0.5s"/> [curious] Kapan dipakai?')
KEYS = {f"grammar:{k}": f"grammar:{k * 8}-0000-4000-8000-{k * 12}" for k in "abc"}
SOURCE = {"title": "～たばかりだ", "heading": "～たばかりだ", "examples": [{"ja": "さっき食べたばかりです。", "id": "", "en": ""}], "similar": [], "questions": [], "facts": [],
          "meaning": {"id": "", "en": ""}, "formation": "", "text": "", "kind": "grammar"}


def test_every_script_line_is_used_and_misheard_words_never_return():
    got = video_board.from_script([{"kind": "pattern", "ref": None, "text": t} for t in SAID], SEGMENTS, "id", True)[1]
    assert [c["text"] for c in got] == SAID
    at = {c["text"]: c["start"] for c in got}
    assert at["Coba jawab!"] == 49.4 and at["食べます jadi 食べた."] == 25.8 and abs(at["来ます jadi 来た."] - 31.2) < 0.1
    assert all(a["start"] <= b["start"] for a, b in zip(got, got[1:], strict=False))
    # Video yang kalimatnya pernah diganti: ucapan tambahan tetap ditulis (docs/73), tetapi salah dengar tidak ditulis dua kali
    loose = video_board.from_script([{"kind": "pattern", "ref": None, "text": t} for t in SAID[:-1]], [*SEGMENTS, {"start": 60.0, "end": 63.0, "text": "Jangan lupa latihan di rumah ya."}], "id", fill=True)[1]
    texts = [c["text"] for c in loose]
    assert "Jangan lupa latihan di rumah ya." in texts and "Coba jawab!" in texts and "素晴らしい答えです。" not in texts


def test_heygen_script_becomes_plain_sentences_with_language_code():
    assert spoken_script.split(RAW) == SAID
    assert [spoken_script.lang_of(t, "id") for t in ("さっき食べた。", "Saya makan.", "Pakai bentuk た.")] == ["ja", "id", "id+ja"]
    assert spoken_script._name("Cara Minta Izin dengan Pola てもいいですか_1080p (1).mp4") == spoken_script._name("Cara Minta Izin dengan Pola てもいいですか")


@pytest.fixture
def library(monkeypatch):
    """Akun HeyGen tiruan: [(judul, naskah)]."""
    rows: list[tuple[str, str]] = []
    monkeypatch.setattr(heygen, "library", lambda: [(str(i), t) for i, (t, _) in enumerate(rows)])
    monkeypatch.setattr(heygen, "script_of", lambda vid: rows[int(vid)][1])
    spoken_script._cache.clear()
    yield rows
    spoken_script._cache.clear()


def _video(db, key, **kw):
    key = KEYS[key]
    user = db.query(User).first()
    captions = [{"start": s["start"], "end": s["end"], "text": s["text"], "tokens": [], "big": False} for s in SEGMENTS]
    captions[3] |= {"role": "example", "n": None}
    captions.append({"start": 9.2, "end": 9.7, "text": "baru saja", "tokens": [], "note": True, "role": "meaning", "n": None, "big": False})
    x = ExplainerVideo(**{"target_key": key, "title": "～たばかりだ", "lang": "id", "status": "approved", "source": SOURCE, "source_hash": "x", "filename": "Pola たばかりだ_1080p.mp4", "size_bytes": 1,
                          "mime_type": "video/mp4", "storage_backend": "local", "original_key": key, "video_key": "v.mp4", "duration": 60.0, "keyed": True, "script": [], "points": "done",
                          "scenes": [{"start": 0.0, "kind": "pattern", "ref": None, "focus_option": None, "order": [], "checked": False}], "captions": captions, "heard": SEGMENTS, "created_by": user.id, **kw})
    db.add(x)
    db.commit()
    return x


def _spoken(d):
    return [c["text"] for c in d["captions"] if not c.get("note")]


def test_live_video_gets_a_proposal_and_one_button_fixes_all(client, db, library, monkeypatch):
    register_admin(client)
    library += [("Video lain", "Halo semuanya. Hari ini kita belajar kosakata di dapur dan di rumah sakit."), ("Pola たばかりだ", RAW)]
    a, b = _video(db, "grammar:a"), _video(db, "grammar:b", filename="nama yang diganti.mp4", status="review")
    r = client.get(ADMIN)
    assert r.status_code == 200, r.text
    items = {i["key"]: i for i in client.get(ADMIN).json()}
    assert items[KEYS["grammar:a"]]["spoken"] == "fix" and items[KEYS["grammar:b"]]["spoken"] == "exact"  # tayang = usulan, belum ditinjau = langsung

    d = client.get(f"{ADMIN}/{a.id}").json()
    assert _spoken(d) == [t for _, _, t in HEARD] and d["spoken"]["origin"] == "heygen" and d["spoken"]["waiting"]
    assert {"start": 49.4, "before": "素晴らしい答えです。", "after": "Coba jawab!"} in d["spoken"]["changed"]
    assert not any(c["after"] == "Saya baru saja makan." for c in d["spoken"]["changed"])
    assert _spoken(client.get(f"{ADMIN}/{b.id}").json()) == SAID

    assert client.post(f"{ADMIN}/spoken/apply").json() == {"videos": 1}
    d = client.get(f"{ADMIN}/{a.id}").json()
    assert _spoken(d) == SAID and d["status"] == "approved" and not d["spoken"]["waiting"] and d["spoken"]["exact"]
    assert next(c for c in d["captions"] if c.get("role") == "example")["text"] == "さっき食べたばかりです。"  # pilihan papan ikut pindah
    assert [c["text"] for c in d["captions"] if c.get("note")] == ["baru saja"]
    assert not [i for i in d["issues"] if i["level"] == "error"]
    assert client.post(f"{ADMIN}/{a.id}/spoken/apply").status_code == 409

    # Subtitle dan sulih suara membaca teks yang sudah benar
    asked = []
    monkeypatch.setattr("app.services.subtitles.get", lambda db, user, kind, vid, title, texts, lang, sure=False: asked.append((texts, sure)) or {"lang": lang, "state": "ready", "lines": []})
    assert client.post(f"{STUDENT}/{a.id}/subtitles", json={"lang": "vi"}).status_code == 200
    assert asked == [(SAID, True)]


def test_pasted_script_and_admin_only(client, db, library):
    register_admin(client)
    x = _video(db, "grammar:c")
    assert client.get(ADMIN).status_code == 200
    db.expire_all()
    assert db.get(ExplainerVideo, x.id).spoken["from"] is None  # tidak ada di HeyGen: teks lama tetap dipakai
    assert client.post(f"{ADMIN}/{x.id}/spoken/find").status_code == 404
    r = client.put(f"{ADMIN}/{x.id}/spoken", json={"text": "Hari ini kita belajar kosakata di dapur dan di rumah sakit. Semangat ya!"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "script_differs"
    d = client.put(f"{ADMIN}/{x.id}/spoken", json={"text": "\n".join(SAID)}).json()
    assert d["spoken"]["waiting"] and d["spoken"]["origin"] == "paste"
    d = client.post(f"{ADMIN}/{x.id}/spoken/apply").json()
    assert "Coba jawab!" in _spoken(d)
    client.cookies.clear()
    register(client, "siswa@example.com")
    for method, path in (("put", f"{x.id}/spoken"), ("post", f"{x.id}/spoken/apply"), ("post", "spoken/apply"), ("post", f"{x.id}/spoken/find")):
        assert client.request(method, f"{ADMIN}/{path}", json={"text": "a"}).status_code == 403


def test_replaced_voice_line_is_kept():
    """Kalimat yang diperbaiki admin (docs/70) tidak kembali ke naskah lama di HeyGen."""
    x = SimpleNamespace(heard=SEGMENTS, lang="id", fixes=[{"action": "voice", "text": "Ayo jawab sekarang!"}],
                        captions=[{"start": 49.4, "end": 50.5, "text": "Ayo jawab sekarang!"}])
    got = [r["text"] for r in spoken_script.fit(x, SAID, False)]
    assert "Ayo jawab sekarang!" in got and "Coba jawab!" not in got and "Pakai bentuk た, lalu tambah ばかり." in got


def test_script_copied_with_furigana_and_long_gesture_tags():
    """Naskah nyata ～てもいいですか di HeyGen (24 Des 2026)."""
    raw = "[ ekspresi senyum ramah dengan dua tangan maju ke depan lalu perlahan diturunkan kembali ]まなび先生です。\nminnasan。。。\nminnasan、今日きょうの授業じゅぎょうはここまでです。最後さいごまでよく頑張がんばりましたね。また次つぎの授業じゅぎょうで会あいましょう!!!!"
    assert spoken_script.split(raw) == ["まなび先生です。", "皆さん。", "皆さん、今日の授業はここまでです。", "最後までよく頑張りましたね。", "また次の授業で会いましょう!"]
    for plain in ("使う jadi 使って, 休む jadi 休んで.", "この文型は物事の本質や本当の原因を強調するフォーマルな表現で、書き言葉でよく使われます。", *SAID):
        assert spoken_script._plain(plain) == plain


def test_repaired_video_drops_misheard_leftovers_and_old_closing():
    heard = [*SEGMENTS[:-1], {"start": 53.0, "end": 53.6, "text": "Terima kasih sudah menonton."}, SEGMENTS[-1], {"start": 60.0, "end": 63.0, "text": "皆さん、今日の授業はここまでです。"}]
    heard.sort(key=lambda s: s["start"])
    x = SimpleNamespace(heard=heard, lang="id", fixes=[{"action": "voice", "text": "皆さん、今日の授業はここまでです。"}], captions=[{"start": 60.0, "end": 63.0, "text": "皆さん、今日の授業はここまでです。"}])
    got = [r["text"] for r in spoken_script.fit(x, [*SAID, "今日の授業は、ここまでです。"], False)]
    assert got[-2:] == ["Sebelum kata benda, tambah の.", "皆さん、今日の授業はここまでです。"] and "Terima kasih sudah menonton." not in got
