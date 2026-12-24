"""Buku soal terenkripsi (docs/104): berkas, kunci jawaban, pembacaan per bagian, paket ZIP, dan simulasi JFT."""
import io
import json
import uuid
import wave
import zipfile

import pytest
from sqlalchemy import text

from app.core import content_crypto as cc
from app.db.session import engine
from app.services import exam_books as svc
from app.services.storage import get_storage
from tests.conftest import register, register_admin

API = "/api/v1"


@pytest.fixture(autouse=True)
def _latar(monkeypatch):
    """Pekerjaan latar dijalankan berurutan supaya hasilnya pasti."""
    queue, busy = [], []

    def spawn(fn, *args):
        queue.append((fn, args))
        if busy:
            return
        busy.append(1)
        try:
            while queue:
                f, a = queue.pop(0)
                f(*a)
        finally:
            busy.clear()
    monkeypatch.setattr(svc, "_spawn", spawn)


def _pdf(pages: int, first_text=None) -> bytes:
    import fitz
    doc = fitz.open()
    n = 1
    for i in range(pages):
        page = doc.new_page()
        lines = [f"問題1 rahasia-halaman-{i + 1}"]
        for _ in range(2):
            lines += [f"{n} これは試験問題の{n}番です。(   )に入れるものはどれですか。", "1 甲乙  2 丙丁  3 戊己  4 庚辛"]
            n += 1
        page.insert_text((50, 80), lines, fontname="japan", fontsize=11)
    return doc.tobytes()


def _wav() -> bytes:
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(8000), w.writeframes(b"\1\0" * 8000)
    return out.getvalue()


def _png() -> bytes:
    from PIL import Image
    out = io.BytesIO()
    Image.new("RGB", (40, 30), "white").save(out, "PNG")
    return out.getvalue()


def _pack(**change) -> bytes:
    qs, n = [], 0
    for section in ("script_vocabulary", "conversation_expression", "listening", "reading"):
        for i in range(3):
            n += 1
            q = {"number": n, "section": section, "question_type": "uji", "instruction": {"en": f"Choose {n}.", "id": f"Pilih {n}."},
                 "stem_ja": f"<u>薬局</u>へ行きます。{n}", "options": [{"text": "いち"}, {"text": "に"}, {"text": "さん"}],
                 "answer": 1 + n % 3, "explanation_id": f"Pembahasan {n}"}
            if section == "script_vocabulary":
                q["category"] = "kanji"
            if section == "listening":
                q |= {"audio": "audio/a.wav", "script_ja": f"naskah-audio-{n}", "stem_ja": None,
                      "options": [{"image": "images/a.png"}, {"image": "images/a.png"}]}
                q["answer"] = 2
            qs.append(q)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        z.writestr("pack.json", json.dumps({"format": "manabi-exam-pack/1", "program": "jft", "title": "Paket uji",
                                            "credits": ["VOICEVOX:玄野武宏"], "questions": qs} | change))
        z.writestr("audio/a.wav", _wav())
        z.writestr("images/a.png", _png())
    return out.getvalue()


def _upload(client, data: bytes, name: str, rights=True, size=700_000):
    keys = [client.post(f"{API}/exam-books/chunk", files={"file": ("p.bin", data[i:i + size])}).json()["key"]
            for i in range(0, len(data), size)]
    return keys, client.post(f"{API}/exam-books", json={"title": "Buku uji", "filename": name, "keys": keys, "rights_confirmed": rights})


def _book(client):
    return client.get(f"{API}/exam-books").json()["items"][0]


def _dump() -> str:
    """Seluruh isi tabel yang bisa memuat isi buku, seperti yang terlihat oleh orang yang hanya memegang database."""
    with engine.connect() as c:
        return "".join(c.execute(text(f"SELECT coalesce(string_agg(t::text, ''), '') FROM {t} t")).scalar() for t in (
            "extraction_jobs", "extracted_questions", "question_options", "question_revisions", "exam_books", "documents"))


# ------------------------------------------------------------------ enkripsi

@pytest.mark.parametrize("size", [0, 1, cc.CHUNK - 1, cc.CHUNK, cc.CHUNK + 1, 3 * cc.CHUNK + 5])
def test_berkas_utuh_dan_sebagian(size):
    plain = bytes(i % 251 for i in range(size))
    box = cc.seal(plain)
    assert len(box) == cc.sealed_size(size) and cc.unseal(box) == plain
    x = cc.Sealed(lambda o, n: box[o:o + n])
    for a, b in ((0, size), (size // 2, size), (max(0, size - 3), size)):
        assert b"".join(x.chunks(a, b)) == plain[a:b]


def test_berkas_dan_teks_yang_diubah_ditolak():
    box = bytearray(cc.seal(b"kunci jawaban"))
    box[-1] ^= 1
    with pytest.raises(cc.ContentCryptoError):
        cc.unseal(bytes(box))
    token = cc.seal_text("1", "soal-a:1")
    assert cc.unseal_text(token, "soal-a:1") == "1" and cc.seal_text("1", "soal-a:1") != token
    with pytest.raises(cc.ContentCryptoError):
        cc.unseal_text(token, "soal-a:2")   # tidak bisa dipindah ke pilihan lain


def test_produksi_tanpa_kunci_menolak_unggahan(client, monkeypatch):
    register_admin(client)
    monkeypatch.setattr(cc, "ready", lambda: False)
    r = client.post(f"{API}/exam-books", json={"title": "x", "filename": "x.pdf", "keys": ["a"], "rights_confirmed": True})
    assert r.status_code == 503 and r.json()["error"]["code"] == "encryption_not_ready"


# ------------------------------------------------------------------ buku PDF

def test_buku_pdf_dibaca_per_bagian_dan_terenkripsi(client, monkeypatch):
    register_admin(client)
    monkeypatch.setattr(svc, "PART_PAGES", 3)
    keys, r = _upload(client, _pdf(7), "buku.pdf", size=9000)
    assert r.status_code == 201, r.text
    b = _book(client)
    assert (b["status"], b["page_count"]) == ("ready", 7), b
    assert [(p["page_from"], p["page_to"], p["status"]) for p in b["parts"]] == [(1, 3, "waiting"), (4, 6, "waiting"), (7, 7, "waiting")]
    storage = get_storage("local")
    assert not any((storage.root / k).exists() for k in keys)   # unggahan terbuka sudah dihapus
    for f in (p for p in storage.root.rglob("*") if p.is_file() and "sealed" in p.parts):
        assert f.read_bytes()[:8] == cc.MAGIC

    b = client.post(f"{API}/exam-books/{b['id']}/read", json={"until": 1}).json()
    b = _book(client)
    assert [p["status"] for p in b["parts"]] == ["review", "waiting", "waiting"]
    client.post(f"{API}/exam-books/{b['id']}/read", json={"until": 3})
    b = _book(client)
    assert [p["status"] for p in b["parts"]] == ["review"] * 3 and sum(p["candidates"] for p in b["parts"]) == 14
    dump = _dump()
    assert "rahasia-halaman" not in dump and "試験問題" not in dump and "甲乙" not in dump

    job = client.get(f"{API}/imports/documents").json()
    doc = b["parts"][1]["document_id"]
    job = next(d for d in job if d["id"] == doc)["latest_job"]["id"]
    cands = client.get(f"{API}/imports/jobs/{job}/candidates").json()["items"]
    assert len(cands) == 6
    data = cands[0]["data"] | {"correct_position": 3, "answer_confirmed": True, "category": "grammar"}
    assert client.patch(f"{API}/imports/candidates/{cands[0]['id']}", json=data).status_code == 200
    ok = client.post(f"{API}/imports/candidates/approve", json={"ids": [cands[0]["id"]], "tags": []}).json()
    assert ok["approved"] == 1, ok
    assert "甲乙" in _dump()                       # teks pilihan soal yang disetujui memang terbaca di database
    with engine.connect() as c:
        rows = c.execute(text("SELECT is_correct, sealed_correct FROM question_options")).all()
        page = c.execute(text("SELECT source_page FROM questions")).scalar()
    assert page == 4 and not any(r[0] for r in rows) and all(r[1].startswith("mnbseal1:") for r in rows)
    q = client.get(f"{API}/questions/{ok['question_ids'][0]}").json()
    assert [o["is_correct"] for o in q["options"]] == [False, False, True, False]
    r = client.post(f"{API}/exam-books/{b['id']}/publish", json={"published": True})
    assert r.status_code == 422   # satu soal belum cukup


def test_syarat_unggah(client, monkeypatch):
    register_admin(client)
    assert _upload(client, _pdf(1), "a.pdf", rights=False)[1].json()["error"]["code"] == "rights_required"
    assert _upload(client, b"x", "a.docx")[1].status_code == 422
    r = client.post(f"{API}/exam-books", json={"title": "x", "filename": "x.pdf", "keys": [f"exam-book/{uuid.uuid4()}/a"], "rights_confirmed": True})
    assert r.status_code == 403
    _upload(client, b"bukan pdf", "a.pdf")
    b = _book(client)
    assert b["status"] == "failed" and "PDF" in b["error_message"]
    client.delete(f"{API}/exam-books/{b['id']}")
    data = _pdf(1)
    _upload(client, data, "a.pdf")
    _upload(client, data, "a.pdf")
    items = client.get(f"{API}/exam-books").json()["items"]
    assert sorted(i["status"] for i in items) == ["failed", "ready"]


def test_pembacaan_terputus_dilanjutkan(client, monkeypatch):
    register_admin(client)
    monkeypatch.setattr(svc, "PART_PAGES", 2)
    asli = svc.prepare
    monkeypatch.setattr(svc, "prepare", lambda _id: None)   # server mati sebelum sempat menyiapkan
    _upload(client, _pdf(3), "a.pdf")
    monkeypatch.setattr(svc, "prepare", asli)
    assert _book(client)["status"] == "preparing"
    with engine.begin() as c:
        c.execute(text("UPDATE exam_books SET updated_at = now() - interval '1 hour'"))
    assert len(_book(client)["parts"]) == 2


# ------------------------------------------------------------------ paket dan simulasi

def _publish_pack(client) -> dict:
    _, r = _upload(client, _pack(), "paket.zip")
    assert r.status_code == 201, r.text
    b = _book(client)
    assert b["status"] == "ready", b
    return b


def test_paket_draf_sampai_ditayangkan(client):
    register_admin(client)
    b = _publish_pack(client)
    items = client.get(f"{API}/exam-books/{b['id']}/questions").json()
    assert items["total"] == 12 and items["items"][0]["number"] == "1"
    assert [o["is_correct"] for o in items["items"][0]["options"]] == [False, True, False]
    assert items["items"][6]["stem_ja"] == "Choose 7."
    assert client.get(f"{API}/practice/mock/jft").json()["total"] == 0
    assert client.get(f"{API}/content-studio/items").status_code == 200
    assert client.post(f"{API}/exam-books/{b['id']}/publish", json={"published": True}).json()["published_at"]
    a = client.get(f"{API}/practice/mock/jft").json()
    assert a["total"] == 12 and a["books"][0]["questions"] == 12
    # tidak ikut latihan umum dan simulasi JLPT
    assert client.get(f"{API}/practice/availability").json()["total"] == 0
    assert client.delete(f"{API}/exam-books/{b['id']}").status_code == 409
    client.post(f"{API}/exam-books/{b['id']}/publish", json={"published": False})
    assert client.delete(f"{API}/exam-books/{b['id']}").status_code == 204
    assert client.get(f"{API}/practice/mock/jft").json()["total"] == 0


def test_paket_salah_ditolak_dengan_nomor_soalnya(client):
    register_admin(client)
    bad = json.loads(zipfile.ZipFile(io.BytesIO(_pack())).read("pack.json"))["questions"]
    bad[1]["answer"] = 9
    _upload(client, _pack(questions=bad), "paket.zip")
    b = _book(client)
    assert b["status"] == "failed" and "Soal ke-2" in b["error_message"]


def test_simulasi_jft_siswa(client):
    register_admin(client)
    b = _publish_pack(client)
    client.post(f"{API}/exam-books/{b['id']}/publish", json={"published": True})
    client.post(f"{API}/auth/logout")
    register(client, email="siswa@example.com")
    assert client.get(f"{API}/exam-books").status_code == 403
    r = client.post(f"{API}/practice/mock/jft", json={"book_id": b["id"]})
    assert r.status_code == 201, r.text
    s = r.json()
    sid = s["id"]
    assert [x["key"] for x in s["timer"]["sections"]] == ["script_vocabulary", "conversation_expression", "listening", "reading"]
    assert s["timer"]["remaining_seconds"] == 3600 and s["config"]["credits"] == ["VOICEVOX:玄野武宏"]
    assert "naskah-audio" not in r.text and "Pembahasan" not in r.text and "correct_option_id\":\"" not in r.text.replace(" ", "")
    first, listen = s["items"][0], [i for i in s["items"] if i["section"] == "listening"]
    assert first["target_text"] == "薬局" and first["stem_ja"].startswith("薬局へ") and first["prompt_i18n"]["id"] == "Pilih 1."

    def answer(item, position):
        return client.post(f"{API}/practice/sessions/{sid}/answers", json={
            "question_id": item["question_id"], "option_id": item["options"][position - 1]["id"]})
    assert client.get(f"{API}/questions/{first['question_id']}").status_code == 404   # halaman soal memuat kunci
    assert answer(first, 2).status_code == 200
    assert answer(listen[0], 1).status_code == 409   # bagiannya belum dibuka
    client.post(f"{API}/practice/sessions/{sid}/next-section")
    assert answer(first, 1).json()["error"]["code"] == "section_locked"
    client.post(f"{API}/practice/sessions/{sid}/next-section")
    assert answer(listen[1], 2).status_code == 200
    assert answer(listen[0], 2).json()["error"]["code"] == "question_closed"

    # audio dan gambar terenkripsi di penyimpanan, tetapi bisa diputar dan digeser
    audio = f"{API}/media/assets/{listen[0]['audio_asset_id']}/file"
    full = client.get(audio)
    assert full.status_code == 200 and full.content == _wav()
    part = client.get(audio, headers={"range": "bytes=10-19"})
    assert part.status_code == 206 and part.content == _wav()[10:20] and part.headers["content-range"] == f"bytes 10-19/{len(_wav())}"
    assert client.get(audio, headers={"range": "bytes=-5"}).content == _wav()[-5:]
    assert client.get(audio, headers={"range": "bytes=999999999-"}).status_code == 416
    assert client.get(f"{API}/media/assets/{listen[0]['options'][0]['image_asset_id']}/file").content == _png()

    client.post(f"{API}/practice/sessions/{sid}/next-section")
    done = client.post(f"{API}/practice/sessions/{sid}/next-section").json()
    res = done["estimated_result"]
    assert done["status"] == "submitted" and res["exam_type"] == "jft" and res["correct"] == 2 and res["total"] == 12
    assert [x["percent"] for x in res["sections"]] == [33, 0, 33, 0] and "bukan skor resmi" in res["disclaimer"]
    assert "naskah-audio-7" in json.dumps(done, ensure_ascii=False)
    client.post(f"{API}/auth/logout")
    register(client, email="lain@example.com")
    assert client.get(audio).status_code == 404


def test_waktu_bersama_habis_mengumpulkan_semua(client):
    register_admin(client)
    b = _publish_pack(client)
    client.post(f"{API}/exam-books/{b['id']}/publish", json={"published": True})
    sid = client.post(f"{API}/practice/mock/jft", json={}).json()["id"]
    with engine.begin() as c:
        c.execute(text("""UPDATE exam_sessions SET config = jsonb_set(config, '{timer,sections,0,used_s}', '3601')"""))
    t = client.post(f"{API}/practice/sessions/{sid}/tick", json={}).json()
    assert t["status"] == "expired"


def test_audio_buku_terenkripsi(client):
    register_admin(client)
    _upload(client, _pdf(1), "a.pdf")
    b = _book(client)
    key = client.post(f"{API}/exam-books/chunk", files={"file": ("p.bin", _wav())}).json()["key"]
    a = client.post(f"{API}/exam-books/{b['id']}/audio", json={"filename": "track 1.wav", "keys": [key]})
    assert a.status_code == 201, a.text
    assert _book(client)["audio"][0]["title"] == "track 1"
    assert client.get(f"{API}/media/assets/{a.json()['id']}/file").content == _wav()
    key = client.post(f"{API}/exam-books/chunk", files={"file": ("p.bin", b"bukan audio")}).json()["key"]
    assert client.post(f"{API}/exam-books/{b['id']}/audio", json={"filename": "x.mp3", "keys": [key]}).status_code == 422
