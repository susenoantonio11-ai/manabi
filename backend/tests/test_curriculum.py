"""Buku kurikulum (docs/139): paket diperiksa, isi hanya untuk siswa yang masuk atau semua orang sesuai pengaturan, edisi lama bisa dipakai lagi."""
import io
import json
import zipfile

import httpx
import pymupdf
import pytest

from app.core.config import get_settings
from tests.conftest import register, register_admin
from tests.test_s3_storage import MP3, _browser_upload, _keys, s3, s3_server  # noqa: F401

ADMIN, SITE = "/api/v1/admin/curriculum", "/api/v1/site/curriculum"


def _part(html="<section id='hari-1'>あ</section>"):
    return json.dumps({"html": html, "symbols": "", "day": 1, "strokes": None, "words": [], "sound": {}}, ensure_ascii=False)


def _lessons(**change):
    return json.dumps({"format": "manabi-class/1", "letters": {}, "days": [{"n": 1, "title": "あ"}], "sound": {"1": {"j": {"v0": [0, 1]}, "i": {}}}} | change, ensure_ascii=False)


def _pack(edition="2026-12-26", drop=None, html=None, lessons=None, more=(), **manifest):
    m = {"format": "manabi-book/1", "slug": "introduce-to-japanese", "title": "Introduce to Japanese", "edition": edition,
         "sections": [{"id": "hari-1", "title": "Hari 1"}, {"id": "h1", "title": "Hiragana 1"}], "anchors": {"latihan-1": "hari-1"}, "audio": ["j1"]} | manifest
    files = {"manabi-book.json": json.dumps(m), "buku.css": "#buku>p{color:#000}".replace(">", " "), "bagian/hari-1.json": _part(html) if html else _part(), "bagian/h1.json": _part(), "suara/j1.mp3": MP3}
    files |= {f"bagian/{x}.json": _part() for x in more}
    if lessons:
        files["kelas.json"] = lessons
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for name, data in files.items():
            if name != drop:
                z.writestr(name, data)
    return b.getvalue()


def _add(client, data=None):
    data = data or _pack()
    form = client.post("/api/v1/uploads/presign", json={"scope": "book", "filename": "buku.zip", "size_bytes": len(data)}).json()
    assert _browser_upload(form, "buku.zip", data).status_code < 300
    return client.post(ADMIN, json={"key": form["key"], "filename": "buku.zip"})


def test_publish_read_and_switch_edition(client, s3):  # noqa: F811
    assert client.get(SITE).json() == {"version": None, "access": "students", "blocked": "login_required", "anchors": {}, "lessons": False, "patterns": [], "with_video": [], "download_access": "students", "downloads": None}
    register_admin(client)
    r = _add(client)
    assert r.status_code == 201, r.text
    first = r.json()
    assert (first["sections"], first["audio"], first["active"]) == (2, 1, True)
    assert len(_keys(s3)) == 4  # css, dua bagian, satu suara. Paket ZIP-nya sudah dihapus
    info = client.get(SITE).json()
    assert info == {"version": first["id"], "access": "students", "blocked": None, "anchors": {"latihan-1": "hari-1"}, "lessons": False, "patterns": [], "with_video": [], "download_access": "students", "downloads": []}
    base = f"{SITE}/{first['id']}"
    part = client.get(f"{base}/sections/hari-1")
    assert part.json()["day"] == 1 and "あ" in part.json()["html"] and part.headers["cache-control"].startswith("private")
    sound = client.get(f"{base}/audio/j1")
    assert sound.content == MP3 and sound.headers["content-type"] == "audio/mpeg"
    assert client.get(f"{base}/style").status_code == 200
    assert client.get(f"{base}/sections/hari-99").status_code == client.get(f"{base}/audio/j9").status_code == 404

    second = _add(client, _pack("2027-01-10")).json()
    assert client.get(SITE).json()["version"] == second["id"]
    assert client.get(f"{base}/sections/hari-1").status_code == 404  # halaman lama diminta memuat ulang
    assert client.post(f"{ADMIN}/{first['id']}/use").json()["active"] is True
    assert [(x["id"], x["active"]) for x in client.get(ADMIN).json()] == [(first["id"], True), (second["id"], False)]


def test_smart_classroom_lessons(client, s3):  # noqa: F811
    register_admin(client)
    old = _add(client).json()
    assert client.get(f"{SITE}/{old['id']}/class").status_code == 404  # paket lama tetap sah, hanya belum memuat isi kelas
    new = _add(client, _pack(lessons=_lessons())).json()
    assert client.get(SITE).json()["lessons"] is True
    r = client.get(f"{SITE}/{new['id']}/class")
    assert r.json()["days"][0]["title"] == "あ" and r.headers["cache-control"].startswith("private")
    client.cookies.clear()
    assert client.get(f"{SITE}/{new['id']}/class").status_code == 401


def _exam(**change):
    lesson = {"n": 1, "week": 1, "part": 3, "name": "Cara mendengar", "goal": "Hari ini kamu membaca pilihan dulu.",
              "quiz": [{"clip": "a1", "passage": "", "ask": "男の人は 何を 飲みますか。", "options": ["こうちゃ", "コーヒー", "みず"], "answer": 1, "why": "Mesin kopinya rusak."},
                       {"clip": "", "passage": "【メモ】 3時に 来ます。", "ask": "何時に 来ますか。", "options": ["1時", "2時", "3時", "4時"], "answer": 3, "why": "Tertulis 3時."}]}
    return json.dumps({"format": "manabi-exam/1", "parts": [{"n": 3, "name": "Mendengar", "ja": "聴解"}], "lessons": [lesson]} | change, ensure_ascii=False)


def _exam_pack(lessons=None, **manifest):
    return _pack(slug="jft-a2", title="Persiapan JFT-Basic A2", sections=[{"id": "hari-1", "title": "Pertemuan 1"}, {"id": "h1", "title": "Bagian 3"}], anchors={}, lessons=lessons, **manifest)


def test_exam_book_fills_the_jft_book_class(client, s3):  # noqa: F811
    """Buku Persiapan JFT-Basic A2 (docs/192): paketnya wajib membawa isi kelas, soal mendengar wajib punya suara, berkas unduhnya satu jilid."""
    register_admin(client)
    no_part = _exam(parts=[{"n": 1, "name": "Huruf", "ja": "文字と語彙"}])
    for wrong in (_exam_pack(), _exam_pack(lessons="{"), _exam_pack(lessons=_exam(format="manabi-reading/1")), _exam_pack(lessons=no_part), _exam_pack(lessons=_exam(), audio=[])):
        r = _add(client, wrong)
        assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected", r.text
    book = _add(client, _exam_pack(lessons=_exam()))
    assert book.status_code == 201 and book.json()["slug"] == "jft-a2", book.text
    info = client.get(f"{SITE}?book=jft-a2").json()
    assert info["lessons"] is True and info["patterns"] == [] and info["version"] == book.json()["id"]
    quiz = client.get(f"{SITE}/{info['version']}/class").json()["lessons"][0]["quiz"]
    assert quiz[0]["clip"] == "a1" and len(quiz[0]["options"]) == 3 and quiz[1]["answer"] == 3
    assert _file(client, "jft-pdf-1", PDF, "buku.pdf").status_code == 200
    assert [f["kind"] for f in client.get(f"{SITE}?book=jft-a2").json()["downloads"]] == ["jft-pdf-1"]
    assert client.get(SITE).json()["downloads"] == [] and client.put(f"{ADMIN}/downloads/jft-pdf-2", json={"key": "x", "filename": "x"}).status_code == 422
    client.cookies.clear()
    assert client.get(f"{SITE}/{info['version']}/class").status_code == 401


def _reading(**change):
    lesson = {"n": 1, "week": 1, "name": "Menemukan orangnya", "goal": "Hari ini kamu bisa menemukan orangnya.", "title": "わたしの へや", "lines": [["へやは 二階{にかい}です。", "Kamar saya di lantai dua."]],
              "words": [["二階", "にかい", "lantai dua"]], "quiz": [{"passage": "へやは 二階{にかい}です。", "ask": "へやは どこですか。", "options": ["一階", "二階", "三階", "四階"], "answer": 2, "why": "Bukti: 二階です."}]}
    return json.dumps({"format": "manabi-reading/1", "lessons": [lesson]} | change, ensure_ascii=False)


def _reading_pack(lessons=None, **manifest):
    return _pack(slug="dokkai-n5", title="読解 N5", sections=[{"id": "hari-1", "title": "Pertemuan 1"}, {"id": "h1", "title": "Minggu 1"}], anchors={}, lessons=lessons, **manifest)


def test_reading_book_fills_the_reading_class(client, s3):  # noqa: F811
    """Buku 読解 N5 (docs/161): paketnya wajib membawa isi kelas, dan berkas unduhnya dua jilid."""
    register_admin(client)
    for wrong in (_reading_pack(), _reading_pack(lessons="{"), _reading_pack(lessons=_reading(format="lain/1")), _reading_pack(lessons=_reading(lessons=[]))):
        r = _add(client, wrong)
        assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected", r.text
    book = _add(client, _reading_pack(lessons=_reading()))
    assert book.status_code == 201 and book.json()["slug"] == "dokkai-n5", book.text
    info = client.get(f"{SITE}?book=dokkai-n5").json()
    assert info["lessons"] is True and info["patterns"] == [] and info["version"] == book.json()["id"]
    assert client.get(SITE).json()["version"] is None  # buku lain tidak ikut tayang
    lesson = client.get(f"{SITE}/{info['version']}/class").json()["lessons"][0]
    assert lesson["quiz"][0]["answer"] == 2 and lesson["lines"][0][0] == "へやは 二階{にかい}です。"
    assert _file(client, "d5-pdf-2", PDF, "jilid2.pdf").status_code == 200 and _file(client, "d5-voiced-1", VOICED, "jilid1.html").status_code == 200
    assert [f["kind"] for f in client.get(f"{SITE}?book=dokkai-n5").json()["downloads"]] == ["d5-voiced-1", "d5-pdf-2"]
    assert client.get(SITE).json()["downloads"] == [] and client.put(f"{ADMIN}/downloads/d5-pdf-3", json={"key": "x", "filename": "x"}).status_code == 422
    client.cookies.clear()
    assert client.get(f"{SITE}/{info['version']}/class").status_code == 401


def _talk(**change):
    line = {"who": "a", "name": "A", "ja": "天気{てんき}です。", "tr": "Ini cuaca.", "panel": "p0", "knot": "Mulai", "pause": 200, "at": [0, 1.5]}
    lesson = {"n": 1, "week": 1, "name": "Contoh", "goal": "Hari ini kamu bisa memberi contoh.", "phrase": ["天気{てんき}です。", "Ini cuaca."], "talks": [{"id": "c1", "title": "Contoh", "note": "", "sound": "j1", "ambience": "", "lines": [line, line | {"who": "b"}]}], "words": [["天気", "てんき", "cuaca"]],
              "quiz": [{"kind": 3, "sound": "j1", "at": [0, 1.5], "options": ["一", "二", "三"], "shown": False, "answer": 2, "why": "Karena dua.", "script": "二です。"}]}
    return json.dumps({"format": "manabi-conversation/1", "lessons": [lesson | change]}, ensure_ascii=False)


def _speak(**change):
    """Kelas bicara 話す satu pertemuan (docs/249): 25 ucapan dan 11 giliran dengan dua arah jawaban."""
    from app.services.conversation_book import SAID_KEYS, TURN_KEYS

    reply = {"ja": "はい。", "intent": "Mengiyakan", "tr": "Ya."}
    return {"big": "天気{てんき}", "title": "Berbicara tentang cuaca", "call": ["Di jalan", "Kamu bertemu tetangga."], "card": ["Tugasmu", "Sapa tetanggamu.", "Cuaca", "Salam"], "sound": "j1",
            "said": {k: {"ja": "天気{てんき}です。", "tr": "Ini cuaca.", "at": [0, 1.5]} for k in SAID_KEYS}, "turns": {k: [reply, reply] for k in TURN_KEYS}} | change


def _talk_pack(lessons=None, **manifest):
    return _pack(slug="kaiwa-n5", title="会話 N5", anchors={}, lessons=lessons, more=["w5-1", "w5-1-gambar"], **({"sections": [{"id": "w5-1", "title": "Pertemuan 1"}, {"id": "w5-1-gambar", "title": "Gambar"}]} | manifest))


def test_conversation_book_fills_the_conversation_class(client, s3):  # noqa: F811
    """Buku 会話 N5 (docs/248): setiap percakapan dan soal wajib punya suara dan gambarnya di paket, dan kunci soalnya harus masuk akal."""
    register_admin(client)
    bad_key = json.loads(_talk())["lessons"][0]["quiz"][0] | {"answer": 4}
    for wrong in (_talk_pack(), _talk_pack(lessons="{"), _talk_pack(lessons=_talk(n=2)), _talk_pack(lessons=_talk(quiz=[bad_key])), _talk_pack(lessons=_talk(talks=[])), _talk_pack(lessons=_talk(), audio=[]), _talk_pack(lessons=_talk(), sections=[{"id": "w5-1", "title": "Pertemuan 1"}])):
        r = _add(client, wrong)
        assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected", r.text
    short = {k: v for k, v in _speak()["said"].items() if k != "s11"}
    for wrong in (_speak(sound="tidak-ada"), _speak(said=short), _speak(turns={"t1": _speak()["turns"]["t1"]}), _speak(call=["Di jalan"])):
        r = _add(client, _talk_pack(lessons=_talk(speak=wrong)))
        assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected", r.text
    assert _add(client, _talk_pack(lessons=_talk())).status_code == 201  # kelas bicara boleh belum ada
    book = _add(client, _talk_pack(lessons=_talk(speak=_speak())))
    assert book.status_code == 201 and book.json()["slug"] == "kaiwa-n5", book.text
    info = client.get(f"{SITE}?book=kaiwa-n5").json()
    assert info["lessons"] is True and info["version"] == book.json()["id"] and client.get(SITE).json()["version"] is None
    lesson = client.get(f"{SITE}/{info['version']}/class").json()["lessons"][0]
    assert lesson["talks"][0]["lines"][1]["who"] == "b" and lesson["quiz"][0]["answer"] == 2
    assert lesson["speak"]["turns"]["t11"][1]["intent"] == "Mengiyakan" and len(lesson["speak"]["said"]) == 25
    assert client.get(f"{SITE}/{info['version']}/sections/w5-1-gambar").status_code == 200
    assert _file(client, "w5-pdf-1", PDF, "buku.pdf").status_code == 200
    assert [f["kind"] for f in client.get(f"{SITE}?book=kaiwa-n5").json()["downloads"]] == ["w5-pdf-1"]
    client.cookies.clear()
    assert client.get(f"{SITE}/{info['version']}/class").status_code == 401


@pytest.mark.parametrize("data", [
    b"PK bukan zip", _pack(drop="suara/j1.mp3"), _pack(drop="manabi-book.json"), _pack(format="lain/1"), _pack(slug="buku-lain"),
    _pack(html="<p>a</p><script>1</script>"), _pack(html="<p onclick='x()'>a</p>"), _pack(html="<a href='javascript:x'>a</a>"),
    _pack(lessons="{"), _pack(lessons=_lessons(format="lain/1")), _pack(lessons=_lessons(days=[{"n": 2}])), _pack(lessons=_lessons(sound={"9": {"j": {"v0": [0, 1]}, "i": {}}})),
    _pack(sections=[{"id": "../x", "title": "x"}]), _pack(anchors={"a": "tidak-ada"}),
], ids=["rusak", "kurang", "tanpa-daftar", "format", "buku-lain", "script", "onclick", "javascript", "kelas-rusak", "kelas-format", "kelas-hari", "kelas-suara", "nama", "tujuan"])
def test_wrong_package_never_goes_live(client, s3, data):  # noqa: F811
    register_admin(client)
    r = _add(client, data)
    assert r.status_code == 422 and r.json()["error"]["code"] == "book_rejected", r.text
    assert client.get(SITE).json()["version"] is None and _keys(s3) == []


def test_only_students_unless_opened(client, s3, monkeypatch):  # noqa: F811
    register_admin(client)
    base = f"{SITE}/{_add(client).json()['id']}"
    monkeypatch.setattr(get_settings(), "student_portal_gate", True)
    assert client.get(f"{base}/sections/hari-1").status_code == 200  # akun official
    paths = ["sections/hari-1", "audio/j1", "style"]
    client.cookies.clear()
    assert [client.get(f"{base}/{p}").status_code for p in paths] == [401] * 3
    register(client, email="siswa@example.com")
    assert client.get(SITE).json()["blocked"] == "student_login_required"
    assert [client.get(f"{base}/{p}").status_code for p in paths] == [403] * 3
    assert client.post("/api/v1/programs/enroll", json={"program": "jlpt", "full_name": "Siswa Uji", "target_level": "N5", "password": "Password123"}).status_code < 300
    assert client.get(SITE).json()["blocked"] is None and client.get(f"{base}/sections/h1").status_code == 200

    for call in (client.get(ADMIN), client.put(f"{ADMIN}/access", json={"access": "public"}), client.post(ADMIN, json={"key": "x", "filename": "x"})):
        assert call.status_code == 403
    client.cookies.clear()
    client.post("/api/v1/auth/login", json={"email": "user@example.com", "password": "Password123"})
    assert client.put(f"{ADMIN}/access", json={"access": "public"}).status_code == 204
    client.cookies.clear()
    assert client.get(SITE).json()["blocked"] is None and client.get(f"{base}/sections/hari-1").status_code == 200


def test_other_account_file_refused(client, s3):  # noqa: F811
    register_admin(client)
    assert client.post(ADMIN, json={"key": "media/lain/buku.zip", "filename": "buku.zip"}).status_code == 403


def _pdf(text):
    with pymupdf.open() as d:
        for _ in range(2):
            d.new_page().insert_text((72, 72), text)
        return d.tobytes()


PDF, NEWER, VOICED = _pdf("lama"), _pdf("edisi baru"), b"<!DOCTYPE html><html><script>1</script></html>"


def _file(client, kind, data, name):
    form = client.post("/api/v1/uploads/presign", json={"scope": "book", "filename": name, "size_bytes": len(data)}).json()
    assert _browser_upload(form, name, data).status_code < 300
    return client.put(f"{ADMIN}/downloads/{kind}", json={"key": form["key"], "filename": name})


def test_download_files(client, s3, monkeypatch):  # noqa: F811
    register_admin(client)
    get = lambda kind: client.get(f"{SITE}/downloads/{kind}")  # noqa: E731
    assert get("pdf").status_code == 404
    assert _file(client, "pdf", VOICED, "salah.pdf").status_code == _file(client, "voiced", PDF, "salah.html").status_code == 422
    assert _keys(s3) == []  # berkas yang ditolak tidak ditinggalkan
    assert _file(client, "pdf", PDF, "buku.pdf").status_code == 200
    r = _file(client, "voiced", VOICED, "buku.html")
    assert [(f["kind"], f["filename"]) for f in r.json()] == [("pdf", "buku.pdf"), ("voiced", "buku.html")]
    assert _file(client, "pdf", NEWER, "baru.pdf").json()[0]["size_bytes"] == len(NEWER)
    assert len(_keys(s3)) == 2  # yang lama diganti
    for kind, data, mime in (("pdf", NEWER, "application/pdf"), ("voiced", VOICED, "text/html")):
        got = httpx.get(get(kind).json()["url"])
        assert got.content == data and got.headers["content-type"].startswith(mime)
        assert got.headers["content-disposition"].startswith("attachment; filename*=UTF-8''Introduce%20to%20Japanese")

    # Siswa dengan program aktif mengunduh PDF bertanda namanya. Versi bersuara dan tamu ditolak, juga saat isi buku dibuka untuk umum.
    monkeypatch.setattr(get_settings(), "student_portal_gate", True)
    assert client.put(f"{ADMIN}/access", json={"access": "public"}).status_code == 204
    client.cookies.clear()
    assert get("pdf").status_code == 401 and client.get(SITE).json()["downloads"] is None
    register(client, email="siswa@example.com")
    assert get("pdf").status_code == 403
    r = client.post("/api/v1/programs/enroll", json={"program": "jlpt", "full_name": "鈴木 Siswa", "target_level": "N5", "password": "Password123"})
    assert r.status_code < 300
    assert [f["kind"] for f in client.get(SITE).json()["downloads"]] == ["pdf"] and get("voiced").status_code == 403
    for _ in range(2):  # unduhan kedua memakai salinan yang sama
        with pymupdf.open(stream=httpx.get(get("pdf").json()["url"]).content) as d:
            assert len(d) == 2 and all("edisi baru" in p.get_text() and "鈴木 Siswa, " in p.get_text() for p in d)
        assert len(_keys(s3)) == 3
    for call in (client.put(f"{ADMIN}/download-access", json={"access": "students"}), client.put(f"{ADMIN}/downloads/pdf", json={"key": "x", "filename": "x"})):
        assert call.status_code == 403

    student = dict(client.cookies)
    client.cookies.clear()
    register_admin(client, email="official2@example.com")
    assert client.put(f"{ADMIN}/download-access", json={"access": "official"}).status_code == 204 and get("pdf").status_code == 200
    client.cookies.clear()
    client.cookies.update(student)
    assert get("pdf").status_code == 403 and client.get(SITE).json()["downloads"] is None
