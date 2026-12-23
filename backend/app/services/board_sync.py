"""Mencocokkan materi guru dengan ucapan video HeyGen (docs/75), tanpa AI dan tanpa database.

Ucapan dan papan selalu sama (user 2026-12-22). Karena itu tulisan materi menggantikan hasil dengar mesin hanya bila kalimat
itu memang diucapkan. Selebihnya papan tetap menulis ucapannya, dan baris materi yang berbeda dilaporkan ke admin:

  same   diucapkan, tulisannya sudah sama
  fixed  diucapkan, salah dengar mesin dibetulkan dengan tulisan materi
  close  mirip, tetapi ada kata yang berbeda. Papan memakai ucapan, admin yang memilih
  note   dibahas dengan kata lain (dicocokkan AI). Ditulis sebagai catatan di samping ucapannya
  missing tidak terdengar di video, jadi tidak ditulis di papan"""
import re
from difflib import SequenceMatcher

from app.services import furigana
from app.services.video_board import _CUES, japanese, norm, sentences

VERSION = 3        # naikkan bila cara membaca atau mencocokkan materi berubah: papan yang belum diperiksa disusun ulang sendiri
MAX_PIECES = 400
GOOD = 0.85        # kemiripan agar tulisan materi dipakai
CLOSE = 0.7        # di bawah ini dianggap kalimat lain
WHOLE = 0.8        # potongan pendek (nama pola) hanya mengganti kalimat yang memang hanya berisi itu
SHORT = {True: 9, False: 12}   # panjang bacaan yang masih dianggap potongan pendek, Jepang dan Latin
GAP = {True: 2, False: 3}      # huruf berurutan yang berbeda = kata lain, bukan salah dengar
_BULLET = re.compile(r"^(?:\s*(?:[•●・◆■□▶→\-–—*#>]+(?=\s|[^\-–—*#>])|\(?\d{1,2}(?:[)）、．]|\.(?!\d))|[①-⑳]))+\s*")
_TIME = re.compile(r"^\s*[\[(]?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?[\])]?\s*(?:[-–~]\s*\d{1,2}:\d{2}\S*)?\s*")
_WHO = re.compile(r"^(?:sensei|manabi sensei|avatar|narator|narrator|マナビ先生|先生|ナレーション)\s*[:：]\s*", re.I)
_PAIR = re.compile(r"\s*(?:[=＝→:：|]|\s[-–—]\s)\s*|\s*[(（](?=[^()（）]{6,}[)）]\s*$)")
_LABEL = re.compile(r"^[^:：]{2,20}[:：]")
_HEAD = {"closing": None, "question": None, "answer": None}  # bagian ini ditentukan ucapan dan Question Bank


def _heading(line: str) -> str | None:
    """Jenis papan dari judul bagian di materi, mis. "Contoh Kalimat" atau "接続"."""
    if len(line) > 28 or re.search(r"[。！？!?]$", line):
        return None
    kind = next((k for k, cue in _CUES.items() if (m := cue.search(line)) and m.start() <= 3), None)
    return None if kind in _HEAD else kind


def _split(line: str) -> list[str]:
    """Kalimat Jepang dan artinya di satu baris menjadi dua potongan, karena diucapkan sebagai dua kalimat."""
    m = _PAIR.search(line)
    if m:
        a, b = line[:m.start()], line[m.end():].rstrip(")） ")
        if japanese(a) != japanese(b) and len(norm(a)) >= 6 and len(norm(b)) >= 6:
            return [a, b]
    return [line]


_KANA = re.compile(r"[ぁ-ゖ]{1,8}")
_CHANGE = re.compile(r"[ぁ-ゖァ-ヺー一-鿿々]+→[ぁ-ゖァ-ヺー一-鿿々]+")   # 触る→触らない


def tidy(text: str) -> list[str]:
    """Baris materi yang siap dicocokkan. Gambar papan tulis dibaca OCR beserta furigananya, dan kotak yang bersebelahan
    tersambung menjadi satu baris, padahal diucapkan sebagai kalimat yang berbeda."""
    rows = [r.strip() for r in re.split(r"[\n\t]+", re.sub(r"</?u>", "", text)) if r.strip()]
    kanji = [{t["r"] for t in furigana.tokens(r) if t["r"]} if japanese(r) else set() for r in rows]
    out: list[str] = []
    for i, row in enumerate(rows):
        words = row.split()
        near = set().union(*kanji[i + 1:i + 3])
        kana = [w for w in (re.sub(r"[A-Za-z0-9.,・|]+", "", w) for w in words) if w]
        hits = sum(w in near for w in kana)
        if kana and all(_KANA.fullmatch(w) for w in kana) and hits * 2 >= len(kana) and hits:
            continue  # baris furigana, bacaannya milik kanji di bawahnya
        words = [w for w in words if not (_KANA.fullmatch(w) and i + 1 < len(rows) and w in kanji[i + 1] and len(words) > 1)]
        row = " ".join(words)
        if japanese(row):
            row = re.sub(r"(?<=[ぁ-ん形])\s*十\s*(?=[ぁ-ん])", "＋", row)      # tanda + terbaca sebagai kanji sepuluh
            row = re.sub(r"(?<=形)\s*[1lI|]\s*(?=[ぁ-ん])", "＋", row)        # atau sebagai angka satu
            row = re.sub(r"(?<=[ぁ-んァ-ヺー一-鿿。！？])\s+\d(?=\s|$)", "", row)  # nomor lepas dari hiasan kotak
        part: list[str] = []
        for w in row.split(" "):
            if (_CHANGE.fullmatch(w) and "グループ" not in w and len(w) > 3) or (japanese(w) and len(row) > len(w) and _heading(w)):
                out += [" ".join(part), w]
                part = []
            else:
                part.append(w)
        out.append(" ".join(part))
    out = [re.sub(r"(\dグループ)\s*(?=[ぁ-ん]{1,3}→)", r"\1: ", r) for r in out if r and r != "十"]
    # Kalimat yang terpotong di akhir baris: 相手に「しないこと」を / 頼むときに使います。
    joined: list[str] = []
    for r in out:
        if joined and re.search(r"[ぁ-ん一-鿿」][をにはがと、]$", joined[-1]) and re.match(r"[ぁ-んァ-ヺ一-鿿「]", r) and not _CHANGE.search(joined[-1]) and not _CHANGE.fullmatch(r) and not _heading(r):
            joined[-1] += r
        else:
            joined.append(r)
    return joined


def pieces(pages: list[dict]) -> list[dict]:
    """Tulisan materi menjadi kalimat yang bisa dicocokkan: [{text, kind}]. kind = judul bagian yang menaunginya."""
    out, seen, kind = [], set(), None
    for page in pages:
        for raw in tidy(page["text"].replace("　", "\n")):
            line = _WHO.sub("", _TIME.sub("", re.sub(r"</?u>|[*_`]{2,}|`", "", raw))).strip()
            line = _BULLET.sub("", line).strip()
            if not line:
                continue
            if (k := _heading(line)) and not (_LABEL.match(line) and len(norm(line)) > 10):
                kind = k
                if len(norm(line)) <= 14 and not re.search(r"[～〜~+＋]", line):
                    continue  # judul saja, papan sudah punya nama bagiannya
            # "Arti: ..." diucapkan sebagai "Artinya, ...", jadi labelnya tidak ikut dicocokkan
            label = m.group() if (m := _LABEL.match(line)) and _heading(m.group()) else ""
            for i, part in enumerate(_split(line[len(label):].strip())):
                for j, text in enumerate(sentences(part) or [part]):
                    n = norm(text)
                    if len(n) < 3 or n in seen or n.isdigit():
                        continue
                    seen.add(n)
                    head = label if not i and not j else ""
                    out.append({"text": text[:600], "kind": _heading(label) if label else kind, "full": f"{head} {text}".strip()[:600], "label": norm(head)})
    return out[:MAX_PIECES]


def _atoms(text: str) -> list[tuple[str, str]]:
    """[(tulisan, bentuk pembanding)] yang bila disambung sama dengan teks dan norm(teks)."""
    if not japanese(text):
        return [(w, norm(w)) for w in re.findall(r"\S+\s*", text)]
    out = []
    for t in furigana.tokens(text):
        if t["r"]:
            out.append((t["s"], re.sub(r"[\W_ー]+", "", furigana.kata_to_hira(t["r"]).lower())))
        else:
            for c in re.findall(r"[A-Za-z]+\s*|.", t["s"], re.S):
                out.append((c, re.sub(r"[\W_ー]+", "", furigana.kata_to_hira(c).lower())))
    return out


def _words(text: str) -> list[str]:
    """Kata isi beserta bacaannya. Satu kata yang berbeda sudah mengubah arti kalimat (窓 dan ドア)."""
    if not japanese(text):
        return [norm(w) for w in text.split()]
    content = ("名詞", "動詞", "形容詞", "形状詞", "副詞", "代名詞")
    same = ("いい", "よい", "良い")  # bacaan 良い berbeda-beda, artinya sama
    return [("" if m["pos"] in content and m["surface"] not in same else "\0") + norm(m["reading"] if re.search(r"[一-鿿々]", m["surface"]) else m["surface"]) for m in furigana.morphemes(text)]


def _other_word(text: str, want: str, ops: list[tuple]) -> bool:
    """Ada kata isi di materi yang sebagian besar bunyinya tidak terdengar."""
    ok = [False] * len(want)
    for tag, a, b, _, _ in ops:
        if tag == "equal":
            ok[a:b] = [True] * (b - a)
    at = 0
    for w in _words(text):
        n = len(w.lstrip("\0"))
        if n and not w.startswith("\0") and sum(ok[at:at + n]) < n * 0.6:
            return True
        at += n
    return False


def _windows(want: str, heard: str, index: dict[str, list[int]], size: int) -> list[tuple[int, int]]:
    """Tempat-tempat di ucapan yang mungkin berisi kalimat ini, dilihat dari potongan huruf yang sama."""
    votes: dict[int, int] = {}
    for i in range(len(want) - size + 1):
        for j in index.get(want[i:i + size], ()):
            votes[(j - i) // 4] = votes.get((j - i) // 4, 0) + 1
    need = max(1, (len(want) - size + 1) * 0.2)
    out = []
    for slot, _ in sorted(((s, v + votes.get(s + 1, 0)) for s, v in votes.items() if v + votes.get(s + 1, 0) >= need), key=lambda x: -x[1])[:12]:
        at = slot * 4
        if all(abs(at - a) > len(want) * 0.4 for a, _ in out):
            slack = max(4, len(want) // 5)
            out.append((max(0, at - slack), min(len(heard), at + 8 + len(want) + slack)))
    return out


def _score(text: str, want: str, heard: str, ja: bool) -> tuple[float, int, int, bool] | None:
    """(kemiripan, awal, akhir, ada kata yang berbeda) untuk bagian ucapan yang paling cocok."""
    m = SequenceMatcher(None, want, heard, autojunk=False)
    blocks = [b for b in m.get_matching_blocks() if b.size >= 2]
    if not blocks:
        return None
    a, b = blocks[0], blocks[-1]
    start, end = max(0, a.b - a.a), min(len(heard), b.b + b.size + (len(want) - b.a - b.size))
    part = heard[start:end]
    m = SequenceMatcher(None, want, part, autojunk=False)
    ops = m.get_opcodes()
    other = any(tag != "equal" and max(i2 - i1, j2 - j1) >= GAP[ja] for tag, i1, i2, j1, j2 in ops)
    return m.ratio(), start, end, other or _other_word(text, want, ops)


def align(items: list[dict], heard: list[dict]) -> tuple[list[dict], list[dict]]:
    """(kalimat papan dengan waktunya, laporan per baris materi)."""
    atoms: list[dict] = []        # potongan ucapan: tulisan, kalimat ke-, waktu
    text = ""
    for u, s in enumerate(heard):
        parts = _atoms(s["text"].strip())
        total = max(1, sum(len(n) for _, n in parts))
        done = 0
        for surface, n in parts:
            t = s["start"] + (s["end"] - s["start"]) * done / total
            done += len(n)
            atoms.append({"s": surface, "at": len(text), "n": len(n), "unit": u, "start": t, "end": s["start"] + (s["end"] - s["start"]) * done / total})
            text += n
    span: dict[int, list[int]] = {}
    for a in atoms:
        w = span.setdefault(a["unit"], [a["at"], a["at"]])
        w[1] = a["at"] + a["n"]
    index = {}
    for size in (2, 4):
        for i in range(len(text) - size + 1):
            index.setdefault(text[i:i + size], []).append(i)

    hits, near = [], {}
    for p, item in enumerate(items):  # perubahan bentuk diucapkan dengan kata penghubung: 触る, jadi, 触らない
        if _CHANGE.fullmatch(item["text"]):
            left, right = (norm(t) for t in item["text"].split("→"))
            for m in re.finditer(f"{re.escape(left)}(?=.{{0,10}}?{re.escape(right)})", text):
                b = text.index(right, m.end()) + len(right)
                if any(w[0] <= m.start() and b <= w[1] for w in span.values()):
                    hits.append((b - m.start(), p, m.start(), b, 1.0))
    # Tanda + di rumus bisa dibaca "プラス"
    ways = [(p, t) for p, item in enumerate(items) for t in dict.fromkeys((item["text"], re.sub(r"[+＋]", "プラス", item["text"]) if japanese(item["text"]) else item["text"]))]
    for p, way in ways:
        want, ja = norm(way), japanese(way)
        for lo, hi in _windows(want, text, index, 2 if ja or len(want) < 6 else 4):
            got = _score(way, want, text[lo:hi], ja)
            if not got:
                continue
            ratio, a, b, other = got[0], lo + got[1], lo + got[2], got[3]
            if ratio < CLOSE:
                continue
            unit = next((w for w in span.values() if w[0] <= (a + b) / 2 < w[1]), (a, b))
            if len(want) <= SHORT[ja] and (b - a) < (unit[1] - unit[0]) * WHOLE:
                continue  # nama pola di dalam contoh kalimat bukan kalimatnya sendiri
            if ratio >= GOOD and not other:
                hits.append((ratio * len(want), p, a, b, ratio))
            elif ratio > near.get(p, (0,))[0]:
                near[p] = (ratio, a, b)

    owner: list[int | None] = [None] * len(atoms)
    used: dict[int, list[tuple[int, int, float]]] = {}
    for _, p, a, b, ratio in sorted(hits, reverse=True):
        mine = [i for i, t in enumerate(atoms) if t["n"] and min(b, t["at"] + t["n"]) - max(a, t["at"]) > t["n"] / 2]
        if not mine or any(owner[i] is not None for i in range(mine[0], mine[-1] + 1)):
            continue
        tag = len([v for vs in used.values() for v in vs])
        for i in range(mine[0], mine[-1] + 1):
            owner[i] = tag
        used.setdefault(p, []).append((mine[0], mine[-1], ratio))

    # Tulisan materi di tempat kalimatnya terdengar, ucapan lain apa adanya
    lines: list[dict] = [{"first": f, "last": z, "piece": p, "text": items[p]["text"]} for p, spots in used.items() for f, z, _ in spots]
    i = 0
    while i < len(atoms):
        if owner[i] is not None:
            i += 1
            continue
        j = i
        while j + 1 < len(atoms) and owner[j + 1] is None and atoms[j + 1]["unit"] == atoms[i]["unit"]:
            j += 1
        rest = "".join(t["s"] for t in atoms[i:j + 1]).strip()
        whole = (i == 0 or atoms[i - 1]["unit"] != atoms[i]["unit"]) and (j + 1 == len(atoms) or atoms[j + 1]["unit"] != atoms[j]["unit"])
        said = re.sub(r"^[\s、。，．,.!?！？)」』]+", "", rest)
        if not whole and atoms[j + 1:j + 2] and owner[j + 1] is not None:
            said = re.sub(r"[\s「『（(\"“]+$", "", said)  # tanda kutip pembuka milik kalimat yang sudah diganti
        if whole or len(norm(said)) >= 3:
            lines.append({"first": i, "last": j, "piece": None, "text": rest if whole else said})
        i = j + 1
    lines.sort(key=lambda x: x["first"])

    captions, report = [], [{"text": x["full"], "kind": x["kind"], "label": x["label"], "state": "missing", "start": None, "heard": ""} for x in items]
    for ln in lines:
        start, end = atoms[ln["first"]]["start"], atoms[ln["last"]]["end"]
        p = ln["piece"]
        prev = captions[-1] if captions else None
        if p is not None:
            r = report[p]
            said = "".join(t["s"] for t in atoms[ln["first"]:ln["last"] + 1]).strip()
            if r["start"] is None:
                r.update(start=round(start, 2), heard=said, state="same" if norm(said) == norm(items[p]["text"]) else "fixed")
            # Kalimat yang di materi terpotong menjadi dua baris tetap satu kalimat di papan
            if prev and prev["piece"] == p - 1 and prev["unit"] == atoms[ln["first"]]["unit"] and items[p - 1]["kind"] == items[p]["kind"] and _wrapped(items[p - 1]["text"], ln["text"]):
                prev["text"] += ("" if japanese(prev["text"][-1] + ln["text"][0]) else " ") + ln["text"]
                prev["end"], prev["piece"] = round(end, 2), p
                continue
            # "Artinya," di depan kalimatnya tetap satu kalimat
            if prev and prev["piece"] is None and prev["unit"] == atoms[ln["first"]]["unit"] and len(norm(prev["text"])) <= 12 and japanese(prev["text"]) == japanese(ln["text"]):
                text_ = ln["text"] if japanese(ln["text"]) else ln["text"][0].lower() + ln["text"][1:]
                prev.update(text=f"{prev['text']}{'' if japanese(text_) else ' '}{text_}", end=round(end, 2), piece=p)
                continue
        captions.append({"start": round(start, 2), "end": round(end, 2), "text": ln["text"], "piece": p, "unit": atoms[ln["last"]]["unit"]})
    for p, (_, a, b) in near.items():
        if report[p]["state"] == "missing":
            mine = [(t, o) for t, o in zip(atoms, owner, strict=True) if t["at"] < b and t["at"] + t["n"] > a]
            # Tempat itu sudah milik baris lain (写真を撮っても), jadi baris ini (窓を開けても) memang tidak terdengar
            if mine and sum(o is not None for _, o in mine) < len(mine) / 2:
                unit = heard[mine[len(mine) // 2][0]["unit"]]
                report[p].update(state="close", start=round(unit["start"], 2), heard=unit["text"].strip())
    for r, x in zip(report, items, strict=True):  # nama pola yang disebut di dalam kalimat memang sudah tertulis
        n = norm(x["text"])
        if r["state"] == "missing" and len(n) >= 4 and (at := text.find(n)) >= 0:
            r.update(state="same", start=round(next(t["start"] for t in atoms if t["at"] + t["n"] > at), 2))
    return captions, report


def _wrapped(a: str, b: str) -> bool:
    return not re.search(r"[。！？.!?:：）)」]$", a) and (japanese(a) == japanese(b)) and (japanese(a) or b[:1].islower())


def sections(scenes: list[dict], captions: list[dict], items: list[dict], scene) -> list[dict]:
    """Bagian papan mengikuti judul di materi bila ucapannya tidak menyebut penandanya. Bagian dari ucapan tidak diubah."""
    out = [dict(s) for s in scenes]
    for kind in ("pattern", "example", "points", "summary"):
        if any(s["kind"] == kind for s in out):
            continue
        first = next((c for c in captions if c.get("piece") is not None and items[c["piece"]]["kind"] == kind and c["end"] > c["start"]), None)
        if first is None or (kind == "summary" and first["start"] < captions[-1]["end"] * 0.6):
            continue
        now = max((s for s in out if s["start"] <= first["start"] + 0.01), key=lambda s: s["start"], default=None)
        if now is None or now["kind"] not in ("opening", "intro", "pattern", "example", "points"):
            continue
        if first["start"] - now["start"] < 0.5:
            if now["kind"] != "opening":
                now.update(kind=kind, ref=1 if kind == "example" else None)
            continue
        out.append(scene(first["start"], kind, 1 if kind == "example" else None))
        out.sort(key=lambda s: s["start"])
    return out


def by_label(report: list[dict], heard: list[dict]) -> list[tuple[int, int]]:
    """Baris berlabel yang labelnya diucapkan, mis. "Rumus: Vて + ..." saat Sensei berkata "rumusnya kata kerja bentuk te ..."."""
    said = [norm(s["text"]) for s in heard]
    out = []
    for i, r in enumerate(report):
        if r["state"] == "missing" and len(r["label"]) >= 2:
            spot = next((j for j, t in enumerate(said) if r["label"] in t), None)
            if spot is not None:
                out.append((i, spot))
    return out


def place_notes(report: list[dict], heard: list[dict], pairs: list[tuple[int, int]]) -> tuple[list[dict], list[dict]]:
    """Catatan papan dari baris materi yang dibahas dengan kata lain. pairs = [(baris, kalimat ucapan)] hasil AI yang sudah diperiksa."""
    report, notes = [dict(r) for r in report], []
    for line, said in pairs:
        if not (0 <= line < len(report) and 0 <= said < len(heard)) or report[line]["state"] != "missing":
            continue
        s = heard[said]
        report[line].update(state="note", start=round(s["start"], 2), heard=s["text"].strip())
        notes.append({"start": round(s["start"], 2), "end": round(s["end"], 2), "text": report[line]["text"], "note": True})
    return report, notes


# ------------------------------------------------------------------ poin papan (docs/78)

def role(row: dict, heading: str) -> str:
    """Tempat baris materi di papan. title = nama pola, selalu tampil sebagai judul papan."""
    text, n, h = row["text"], norm(row["text"]), norm(heading)
    if h and len(n) >= 2 and n in h and not re.search(r"[。！？!?＋+→]", text):
        return "title"
    if re.search(r"\d\s*グループ", text):
        return "group"
    if _CHANGE.fullmatch(text):
        return "change"
    if row["kind"] == "example" or (japanese(text) and re.search(r"[。？！?!]$", text) and h and h in n):
        return "example"
    if re.search(r"[＋+]", text):
        return "form"
    return row["kind"] if row["kind"] in ("points", "summary") else "text"


def mark(captions: list[dict], report: list[dict], heading: str) -> list[dict]:
    """Beri tempat papan (role, n) pada kalimat yang memuat poin materi. Kalimat tanpa role tidak ditulis di papan (user 2026-12-23):
    sapaan, pertanyaan, dan ajakan Sensei cukup terdengar. Poin yang dibahas tetapi tidak punya kalimat sendiri menjadi catatan."""
    out = [dict(c) for c in captions]
    have = {c["n"] for c in out if c.get("role") and c.get("n") is not None}
    names = [norm(r["text"]) for r in report]
    for i, r in enumerate(report):
        where = role(r, heading)
        if where == "title" or r["start"] is None or i in have:
            continue
        free = [c for c in out if not c.get("role") and abs(c["start"] - r["start"]) < 15]
        near = lambda c: abs(c["start"] - r["start"])  # noqa: E731
        want = {names[i], norm(re.sub(r"^[^:：]{2,20}[:：]\s*", "", r["text"]))}
        # Baris yang di materi terpotong dua sudah disambung menjadi satu kalimat
        pair = {names[i] + names[i + 1]} if i + 1 < len(names) else set()
        hit = min((c for c in free if norm(c["text"]) in want | pair), key=near, default=None)
        if hit is None and r["state"] == "close":
            hit = min((c for c in free if near(c) < 0.06 and not c.get("note")), key=near, default=None)
        if hit is not None:
            hit.update(role=where, n=i)
            if norm(hit["text"]) in pair - want:
                have.add(i + 1)
        elif r["state"] != "close":
            out.append({"start": r["start"], "end": r["start"] + 0.5, "text": r["text"], "note": True, "role": where, "n": i})
    return out
