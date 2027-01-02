"""Persiapan per paket dan kunci berurutan (docs/250): nomor tetap per jenis, bagian simulasi, paket utuh, dan kunci yang dijaga server."""
import uuid
from types import SimpleNamespace

from app.models import ExamSession, PrepPack, Question
from app.services import prep_packs
from tests.conftest import register, register_admin
from tests.test_exam_pack import _jlpt, _send, _zip
from tests.test_exam_setup import _kinds
from tests.test_practice import _opt

P = "/api/v1/practice"
GRAMMAR = {"kind": "prep", "level": 4, "category": "grammar", "source": "next", "reveal": "each"}


def _as(client, email):
    client.post("/api/v1/auth/logout")
    assert client.post("/api/v1/auth/login", json={"email": email, "password": "Password123"}).status_code == 200


def _student(client, email="siswa@example.com"):
    register(client, email=email)
    return email


def _share(db):
    """Soal terlihat semua siswa."""
    db.query(Question).update({Question.owner_id: None})
    db.commit()


def _packs(client, **b):
    r = client.post(f"{P}/setup/packages", json={**GRAMMAR, **b})
    assert r.status_code == 200, r.text
    return r.json()


def _start(client, **b):
    r = client.post(f"{P}/setup/start", json={**GRAMMAR, **b})
    assert r.status_code == 201, r.text
    return client.get(f"{P}/sessions/{r.json()['id']}").json()


def _solve(client, s, n=None):
    for i in s["items"][:n]:
        if not i["answer"]:
            r = client.post(f"{P}/sessions/{s['id']}/answers", json={"question_id": i["question_id"], "option_id": _opt(i, 1)})
            assert r.status_code == 200, r.text


def test_numbers_are_fixed_and_simulation_parts_come_after(client, db):
    register_admin(client)
    _kinds(client, db, 4, "Buku minggu 1", {"fill_blank": 27, "sentence_order": 12}, "grammar")
    _share(db)
    assert _send(client, _jlpt()).status_code == 201
    _student(client)
    got = _packs(client)
    assert [(p["title"], p["questions"]) for p in got["packages"]] == [("BP.000001", 20), ("BP.000002", 19), ("BP.000003", 21)]
    # Setiap paket memuat kedua jenis soalnya, dan namanya tidak memakai nama simulasi
    assert all([x["ja"] for x in p["parts"]][:2] == ["文の文法１", "文の文法２"] for p in got["packages"])
    for cat, code, n in (("kanji", "KJ", 12), ("vocabulary", "KK", 16), ("reading", "DK", 8), ("listening", "CK", 28)):
        assert [(p["title"], p["questions"]) for p in _packs(client, category=cat)["packages"]] == [(f"{code}.000001", n)]
    # Soal baru mendapat nomor berikutnya, nomor lama tidak bergeser
    ids = [p["id"] for p in got["packages"]]
    _as(client, "user@example.com")
    _kinds(client, db, 4, "Aaa terbit belakangan", {"text_grammar": 16}, "grammar")
    _share(db)
    _as(client, "siswa@example.com")
    now = _packs(client)["packages"]
    assert [p["id"] for p in now[:3]] == ids and [(p["title"], p["questions"]) for p in now[3:]] == [("BP.000004", 16)]
    # Level dan ujian lain punya nomor sendiri
    assert _packs(client, level=3)["packages"] == []


def test_small_publications_fill_one_pack(client, db):
    register_admin(client)
    _student(client)
    for n in range(3):
        _as(client, "user@example.com")
        _kinds(client, db, 4, f"Kuis {n}", {"fill_blank": 3}, "grammar")
        _share(db)
        _as(client, "siswa@example.com")
        assert [(p["title"], p["questions"]) for p in _packs(client)["packages"]] == [("BP.000001", 3 * (n + 1))]
    _start(client)
    _as(client, "user@example.com")
    _kinds(client, db, 4, "Sesudah dibuka", {"fill_blank": 2}, "grammar")
    _share(db)
    _as(client, "siswa@example.com")
    assert [p["questions"] for p in _packs(client)["packages"]] == [9, 2]


def test_prep_opens_one_pack_after_another(client, db):
    register_admin(client)
    _kinds(client, db, 4, "Buku", {"fill_blank": 40}, "grammar")
    _share(db)
    _student(client)
    one, two = _packs(client)["packages"]
    assert (one["locked"], two["locked"], two["after"]) == (False, True, "BP.000001")
    refused = client.post(f"{P}/setup/start", json={**GRAMMAR, "source": "pick", "package_ids": [two["id"]]})
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "pack_locked"
    # Belum ada yang selesai: campuran acak pun membuka paket pertama, bukan isi paket yang terkunci
    plan = client.post(f"{P}/setup/plan", json={**GRAMMAR, "source": "auto", "count": 5}).json()
    assert plan["pack"]["title"] == "BP.000001" and plan["total"] == 20
    s = _start(client)
    assert s["config"]["rules"]["pack"]["title"] == "BP.000001" and s["config"]["title"].endswith("BP.000001")
    _solve(client, s, 7)
    got = _packs(client)["packages"]
    assert (got[0]["running"], got[0]["answered"], got[1]["locked"]) == (True, 7, True)
    # Mulai lagi = melanjutkan, bukan dari awal
    again = _start(client)
    assert again["id"] == s["id"]
    _solve(client, again)
    got = _packs(client)
    assert [(p["done"], p["locked"]) for p in got["packages"]] == [(True, False), (False, False)] and got["next_id"] == two["id"]
    assert got["packages"][0]["score"] == 100
    # Campuran acak hanya dari yang selesai
    mine = {i["question_id"] for i in s["items"]}
    mix = _start(client, source="auto", count=10)
    assert mix["total_questions"] == 10 and {i["question_id"] for i in mix["items"]} <= mine
    # Urutan soalnya sama untuk semua siswa, dan kunci siswa lain tidak ikut terbuka
    _student(client, "lain@example.com")
    other = _start(client)
    assert [i["question_id"] for i in other["items"]] == [i["question_id"] for i in s["items"]] and _packs(client)["packages"][1]["locked"]
    # Akun official tidak dikunci
    _as(client, "user@example.com")
    assert not any(p["locked"] for p in _packs(client)["packages"])


def test_simulations_open_in_order_and_time_out_counts(client, db):
    register_admin(client)
    for n in ("0002", "0001"):
        assert _send(client, _zip(name=f"JFT.Simulasi.{n}", audio_title=f"JFT-choukai-Simulasi.{n}")).status_code == 201
    _student(client)
    sim = {"kind": "jft", "category": None, "reveal": "end"}
    one, two = _packs(client, **sim)["packages"]
    assert [one["title"], two["title"], two["locked"], one["questions"]] == ["Simulasi 0001", "Simulasi 0002", True, 60]
    assert client.post(f"{P}/setup/start", json={"kind": "jft", "source": "pick", "package_ids": [two["id"]]}).status_code == 409
    # Mengerjakan Persiapan tidak menyelesaikan simulasinya
    words = _packs(client, exam="jft", category="vocabulary")["packages"]
    assert [(p["title"], p["questions"]) for p in words] == [("KK.000001", 15), ("KK.000002", 15)]
    _solve(client, _start(client, exam="jft", category="vocabulary"))
    assert _packs(client, **sim)["packages"][1]["locked"]
    # Dikumpulkan sebelum semua dijawab: belum selesai
    s = _start(client, **sim)
    assert s["total_questions"] == 60
    _solve(client, s, 3)
    client.post(f"{P}/sessions/{s['id']}/submit")
    assert _packs(client, **sim)["packages"][1]["locked"]
    # Waktunya habis: selesai
    s = _start(client, **sim)
    row = db.get(ExamSession, uuid.UUID(s["id"]))
    row.status = "expired"
    db.commit()
    got = _packs(client, **sim)["packages"]
    assert got[0]["done"] and not got[1]["locked"]


def test_renumber_moves_simulation_parts_first(client, db, monkeypatch):
    register_admin(client)
    _kinds(client, db, 4, "Buku", {"fill_blank": 20}, "grammar")
    _share(db)
    assert _send(client, _jlpt()).status_code == 201
    _student(client)
    ids = [p["id"] for p in _packs(client)["packages"]]
    monkeypatch.setattr(prep_packs, "SIMULATION_FIRST", True)
    assert prep_packs.renumber(db) == 2
    db.commit()
    assert [(p["id"], p["title"]) for p in _packs(client)["packages"]] == [(ids[1], "BP.000001"), (ids[0], "BP.000002")]
    assert db.query(PrepPack).count() == 2


def test_split_keeps_passages_together_and_spreads_kinds():
    item = lambda n, kind, group=None: SimpleNamespace(id=n, kind=kind, group=group, order=n)  # noqa: E731
    parts = prep_packs.split([item(n, "a") for n in range(60)] + [item(100 + n, "b", f"bacaan{n // 4}") for n in range(24)])
    assert len(parts) == 4 and sum(map(len, parts)) == 84 and all({i.kind for i in p} == {"a", "b"} for p in parts)
    where = {}
    for n, p in enumerate(parts):
        for i in p:
            if i.group is not None:
                where.setdefault(i.group, set()).add(n)
    assert all(len(x) == 1 for x in where.values())
    assert prep_packs.simulation_title("JLPT.N3.Simulasi.0012") == "Simulasi 0012" and prep_packs.simulation_title("Paket A") == "Paket A"


def test_one_part_of_a_reviewed_pack_goes_to_preparation_only(client, db):
    """Terbit per kelas (docs/251): hanya kelas itu yang terlihat, nomornya dibuat sendiri, dan Simulasi menunggu paketnya terbit lengkap."""
    admin = "/api/v1/admin/exam-packs"
    student = _student(client)
    client.post("/api/v1/auth/logout")
    register_admin(client)
    rid = _send(client, _jlpt()).json()[0]["record_id"]
    assert client.put(f"{admin}/{rid}/parts/reading", json={"published": True}).status_code == 409      # sudah terbit lengkap
    client.put(f"{admin}/{rid}/published", json={"published": False})
    assert client.post(f"{admin}/{rid}/numbers").json() == []

    def seen():
        _as(client, student)
        assert client.put(f"{admin}/{rid}/parts/grammar", json={"published": True}).status_code == 403
        assert client.post(f"{admin}/{rid}/numbers").status_code == 403
        out = {c: [(p["title"], p["questions"]) for p in _packs(client, category=c)["packages"]] for c in ("kanji", "vocabulary", "grammar", "reading", "listening")}
        sims = _packs(client, kind="jlpt", category=None)["packages"]
        auto = client.post(f"{P}/setup/plan", json={"kind": "jlpt", "level": 4, "source": "auto"})
        _as(client, "user@example.com")
        return {k: v for k, v in out.items() if v}, [p["title"] for p in sims], auto.json()["total"]

    assert seen() == ({}, [], 0)
    r = client.put(f"{admin}/{rid}/parts/reading", json={"published": True})
    assert r.status_code == 200 and r.json()["parts"] == ["reading"] and r.json()["published"] is False
    assert client.post(f"{admin}/{rid}/numbers").json() == [{"category": "reading", "questions": 8, "packs": ["DK.000001"]}]
    assert seen() == ({"reading": [("DK.000001", 8)]}, [], 0)
    client.put(f"{admin}/{rid}/parts/listening", json={"published": True})
    assert client.get(f"{admin}/{rid}").json()["parts"] == ["reading", "listening"]
    parts, sims, auto = seen()
    assert list(parts) == ["reading", "listening"] and sims == [] and auto == 0
    # Audionya bisa diputar siswa walau simulasinya belum terbit
    heard = next(x for x in client.get(f"{admin}/{rid}").json()["items"] if x["category"] == "listening")
    _as(client, student)
    assert client.get(f"/api/v1/media/assets/{heard['audio_asset_id']}/file").status_code == 200
    _as(client, "user@example.com")
    # Ditarik per kelas, lalu terbit lengkap: nomor yang sudah dibuat tetap
    client.put(f"{admin}/{rid}/parts/listening", json={"published": False})
    assert list(seen()[0]) == ["reading"]
    client.put(f"{admin}/{rid}/published", json={"published": True})
    parts, sims, auto = seen()
    assert parts["reading"] == [("DK.000001", 8)] and len(parts) == 5 and sims == ["Simulasi 0001"] and auto > 0
    assert {c["category"]: c["packs"] for c in client.post(f"{admin}/{rid}/numbers").json()}["listening"] == ["CK.000001"]
    # Menarik paketnya menyembunyikan semua kelasnya, juga yang dulu terbit sendiri
    client.put(f"{admin}/{rid}/published", json={"published": False})
    assert seen() == ({}, [], 0) and client.get(f"{admin}/{rid}").json()["parts"] == []
    assert client.put(f"{admin}/{rid}/parts/apa", json={"published": True}).status_code == 422


def test_jlpt_listening_is_not_taken_for_jft(client, db):
    """Materi yang hanya punya audio (tanpa dokumen) dulu dianggap JFT begitu ada satu materi audio JFT, lalu choukainya hilang dari JLPT."""
    from app.models import LearningMaterial, MediaAsset, PrepPackQuestion
    from app.models.enums import MediaKind
    from app.services import learning_material_service as lms
    student = _student(client)
    client.post("/api/v1/auth/logout")
    register_admin(client)
    assert _send(client, _zip()).status_code == 201
    rid = _send(client, _jlpt()).json()[0]["record_id"]
    # Membuka Media Library memberi setiap audio baris materi sendiri, tanpa dokumen
    for a in db.query(MediaAsset).filter_by(kind=MediaKind.AUDIO).order_by(MediaAsset.title):
        lms.register_media(db, a)
    db.commit()
    assert db.query(LearningMaterial).filter_by(document_id=None).count() == 2
    assert client.post(f"/api/v1/admin/exam-packs/{rid}/numbers").json()[-1]["packs"] == ["CK.000001"]
    _as(client, student)
    assert [p["title"] for p in _packs(client, category="listening")["packages"]] == ["CK.000001"]
    jft = _packs(client, exam="jft", category="listening")["packages"]
    assert [p["title"] for p in jft] == ["CK.000001"]
    assert len(_packs(client, kind="jft", category=None)["packages"]) == 1

    # Nomor yang terlanjur dibuat di JFT pindah ke JLPT, dan paket kosongnya tidak tertinggal
    old = db.query(PrepPack).filter_by(exam="jlpt", code="CK").one()
    old.exam, old.level, old.number = "jft", 0, 2
    db.commit()
    assert [p["title"] for p in _packs(client, category="listening")["packages"]] == ["CK.000001"]
    db.expire_all()
    assert [p.number for p in db.query(PrepPack).filter_by(exam="jft", code="CK")] == [1]
    assert db.query(PrepPackQuestion).count() == len({q.question_id for q in db.query(PrepPackQuestion)})
