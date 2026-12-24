"""Susun bagian papan dan teks ucapan untuk video avatar (docs/65), tanpa AI dan tanpa database.

Papan menulis kalimat yang sama dengan yang diucapkan, jadi yang dicari hanya waktunya. Dua cara, dicoba berurutan:
1. Video membacakan naskah per bagian yang ditulis admin: tiap kalimat naskah dipasang pada detik saat terdengar.
2. Video tanpa naskah di MANABI: teksnya dari hasil dengar mesin, dan bagiannya dari penanda yang biasa diucapkan guru
   (例文, 接続, ポイント, まとめ, dan seterusnya). Hasilnya selalu ditinjau admin sebelum tayang."""
import re
from difflib import SequenceMatcher

from app.services import furigana

KINDS = ("opening", "closing", "intro", "pattern", "example", "compare", "points", "question", "arrange", "answer", "summary")
MIN_READ = 0.2     # bagian ucapan yang harus berasal dari naskah, selebihnya papan disusun dari ucapannya
MIN_SAME = 0.6     # bagian naskah yang harus terdengar di video agar dianggap naskah yang sama
_SENT = re.compile(r"[^。！？.!?]+[。！？.!?]*[」』\"”]?\s*")
_CUES = {
    "example": r"例文|れいぶん|\bcontoh(?:nya)?\b|\bexample\b",
    "points": r"ポイント|大切なこと|注意|\bpoin(?:nya)?\b|\bpenting\b|\bkey point\b|\bimportant\b",
    "pattern": r"接続|作り方|つくりかた|せつぞく|意味|いみ|文型|\bbentuk(?:nya)?\b|\brumus(?:nya)?\b|\bpolanya\b|\barti(?:nya)?\b|\bmakna(?:nya)?\b|\bmeaning\b|\bmeans\b|\bstructure\b|\bformation\b",
    "summary": r"まとめ|\bkesimpulan(?:nya)?\b|\brangkuman(?:nya)?\b|\bringkasan(?:nya)?\b|\bsummary\b|\bto sum up\b",
    "answer": r"正解|答えは|\bjawaban(?:nya)?\b|\bthe answer\b",
    "question": r"問題|もんだい|\bsoal\b|\bquestion\b",
    "closing": r"授業はここまで|最後まで[^。]*頑張|次の授業で|お疲れ様|お疲れさま|また次の授業|\bsampai di sini\b|\bsampai jumpa\b|\bthat is all\b|\bthat's all\b|\bsee you\b",
}
_CUES = {k: re.compile(v, re.I) for k, v in _CUES.items()}


_JA = re.compile(r"[ぁ-ゖァ-ヺ一-鿿々]")


def japanese(text: str) -> bool:
    return bool(_JA.search(text))


def norm(text: str, lang: str = "") -> str:
    """Bentuk pembanding: Jepang menjadi bacaan hiragana (他ならない = ほかならない), lainnya huruf kecil tanpa tanda baca.
    Dilihat dari tulisannya, bukan dari bahasa video, karena satu video bisa memakai dua bahasa."""
    if japanese(text):
        try:
            text = furigana.reading_text(furigana.tokens(text))
        except Exception:  # noqa: BLE001 - tanpa bacaan, bandingkan tulisannya saja
            pass
        text = furigana.kata_to_hira(text)
    return re.sub(r"[\W_ー]+", "", text.lower())


def sentences(text: str) -> list[str]:
    return [m.group().strip() for m in _SENT.finditer(text) if m.group().strip()]


def same(part: str, whole: str) -> float:
    """Seberapa banyak `part` terdengar berurutan di `whole` (0..1)."""
    if not part or not whole:
        return 0.0
    m = SequenceMatcher(None, part, whole, autojunk=False)
    return sum(b.size for b in m.get_matching_blocks() if b.size >= min(3, len(part))) / len(part)


def _scene(start: float, kind: str, ref: int | None = None, **extra) -> dict:
    return {"start": round(max(0.0, start), 2), "kind": kind, "ref": ref, "focus_option": None, "order": [], "checked": False, **extra}


def _length(n: str) -> float:
    """Perkiraan detik untuk mengucapkan satu bentuk pembanding: satu huruf kana jauh lebih lama daripada satu huruf Latin."""
    return max(0.2, sum(1 / 7 if _JA.match(ch) else 1 / 14 for ch in n))


def _fill(found: list[list], free: list[dict], ends: list[float], exact: bool) -> None:
    """Kalimat naskah yang salah didengar mesin (docs/104) dipasang di antara dua kalimat yang dikenali, menggantikan hasil dengar di
    celah itu. found = [[adegan, kalimat, pembanding, mulai]], free = hasil dengar di luar naskah, yang terpakai ditandai used."""
    i = 0
    while i < len(found):
        if found[i][3] is not None:
            i += 1
            continue
        j = i
        while j < len(found) and found[j][3] is None:
            j += 1
        lo, hi = found[i - 1][3] if i else 0.0, found[j][3] if j < len(found) else ends[-1]
        need = [_length(f[2]) for f in found[i:j]]
        gap = [s for s in free if lo <= (s["start"] + s["end"]) / 2 < hi and not s.get("used")]
        long = sum(s["end"] - s["start"] for s in gap)
        if gap and (exact or 0.3 <= long / sum(need) <= 3):
            at, done = [(s["start"], s["end"] - s["start"]) for s in gap], 0.0
            for f, n in zip(found[i:j], need, strict=True):
                left = long * done / sum(need)
                for a, d in at:
                    if left < d - 1e-6 or a == at[-1][0]:
                        f[3] = a + min(left, d)
                        break
                    left -= d
                near = min(at, key=lambda x: abs(x[0] - f[3]))[0]
                f[3] = near if abs(near - f[3]) < 0.7 else f[3]
                done += n
            for s in gap:
                s["used"] = True
        elif exact:  # mesin tidak mendengarnya sama sekali: waktunya dibagi dengan kalimat sebelumnya
            first = [_length(found[i - 1][2])] if i else []
            at = sum(first)
            for f, n in zip(found[i:j], need, strict=True):
                f[3] = lo + (hi - lo) * at / (sum(first) + sum(need))
                at += n
        i = j


def from_script(script: list[dict], segments: list[dict], lang: str, exact: bool = False, fill: bool = False) -> tuple[list[dict], list[dict]] | None:
    """(adegan, teks) bila video mengucapkan naskah ini. script = [{kind, ref, focus_option, order, text}].
    exact = suaranya dibuat mesin dari naskah ini, jadi yang terdengar berbeda pasti salah dengar (docs/104).
    fill = suaranya sama, tetapi ada kalimat yang dipotong atau diganti sesudahnya."""
    heard, times = "", []
    for s in segments:
        t = norm(s["text"], lang)
        heard += t
        times += [s["start"] + (s["end"] - s["start"]) * i / max(1, len(t)) for i in range(len(t))]
    pieces: list[tuple[int, str, str]] = []  # (adegan ke-, kalimat asli, bentuk pembanding)
    for i, sc in enumerate(script):
        pieces += [(i, line, norm(line, lang)) for line in sentences(sc["text"])]
    want = "".join(p[2] for p in pieces)
    if len(want) < 20 or not heard:
        return None
    blocks = [b for b in SequenceMatcher(None, want, heard, autojunk=False).get_matching_blocks() if b.size >= 3]
    # Opening Jepang di video berbahasa lain sulit didengar mesin, jadi yang dinilai isi pelajarannya
    core = [0, 0]
    at, found = 0, []
    for i, text, n in pieces:
        end = at + len(n)
        hits = [(max(b.a, at), b) for b in blocks if b.a < end and b.a + b.size > at]
        got = sum(min(b.a + b.size, end) - max(b.a, at) for _, b in hits)
        if script[i]["kind"] not in ("opening", "closing"):
            core[0] += got
            core[1] += len(n)
        start = None
        if hits and got >= len(n) * 0.35:
            a, b = hits[0]
            j = max(0, b.b + (a - b.a) - (a - at))  # mundur ke awal kalimat
            start = times[min(j, len(times) - 1)]
        found.append((i, text, start))
        at = end
    if not core[1] or core[0] / core[1] < MIN_SAME:
        return None
    # Naskah yang hanya kerangka pendek tidak boleh menyingkirkan penjelasan lain yang terdengar di video
    if sum(b.size for b in blocks) / len(heard) < MIN_READ:
        return None
    free, at = [], 0
    for s in segments:
        n = len(norm(s["text"], lang))
        got = sum(max(0, min(b.b + b.size, at + n) - max(b.b, at)) for b in blocks)
        if n and got < n * 0.4:
            free.append({**s, "short": n < 3})
        at += n
    last, rows = 0.0, []
    for (i, text, start), (_, _, n) in zip(found, pieces, strict=True):
        if start is not None and start < last:
            start = None
        last = last if start is None else start
        rows.append([i, text, n, start])
    if exact or fill:
        _fill(rows, free, [s["end"] for s in segments], exact)
    if fill:  # di antara dua kalimat naskah tidak ada ucapan lain, jadi sisanya salah dengar. Sesudah kalimat terakhir bisa ada tambahan
        last = max(r[3] for r in rows if r[3] is not None)
        free = [s for s in free if s["start"] > last]
    scenes, captions, done = [], [], set()
    for i, text, _, start in rows:
        if start is None or (captions and start < captions[-1]["start"]):
            continue
        captions.append({"start": round(start, 2), "end": 0.0, "text": text})
        if i not in done:
            done.add(i)
            sc = script[i]
            scenes.append(_scene(start, sc["kind"], sc.get("ref"), focus_option=sc.get("focus_option"), order=list(sc.get("order") or [])))
    # Kalimat yang diucapkan di luar naskah tetap ditulis di papan, karena papan selalu sama dengan ucapan
    if not exact:
        captions += [{"start": s["start"], "end": 0.0, "text": s["text"]} for s in free if not s.get("used") and not s["short"] and s["start"] >= scenes[0]["start"]]
    captions.sort(key=lambda c: c["start"])
    for a, b in zip(captions, captions[1:] + [{"start": segments[-1]["end"]}], strict=True):
        a["end"] = round(max(a["start"], b["start"]), 2)
    return scenes, captions


def from_cues(source: dict, segments: list[dict], lang: str) -> list[dict]:
    """Bagian papan dari penanda yang diucapkan. Isinya tetap kalimat yang terdengar."""
    said = [norm(s["text"], lang) for s in segments]
    examples = [norm(x["ja"]) for x in source["examples"]]
    similar = [norm(x["pattern"]) for x in source["similar"]]
    out: list[dict] = []
    nth = question = 0

    def add(i: int, kind: str, ref: int | None = None, **extra) -> None:
        if out and segments[i]["start"] - out[-1]["start"] < 0.5:
            out.pop()
        out.append(_scene(segments[i]["start"], kind, ref, **extra))

    for i, s in enumerate(segments):
        text, now = s["text"], (out[-1]["kind"] if out else None)
        if i == 0:
            add(0, "opening" if re.search(r"こんにちは|ようこそ|こんばんは|\bhalo\b|\bhello\b|selamat datang|welcome", text, re.I) else "intro")
            continue
        if now == "closing":
            continue
        if _CUES["closing"].search(text) and i >= len(segments) * 0.6:
            add(i, "closing")
        elif now == "summary":
            continue
        elif _CUES["summary"].search(text):
            add(i, "summary")
        elif source["questions"] and _CUES["answer"].search(text) and question:
            if now != "answer":
                add(i, "answer", question, focus_option=source["questions"][question - 1]["answer"])
        elif _CUES["question"].search(text) and question < len(source["questions"]) and now != "question":
            question += 1
            add(i, "question", question)
        elif _CUES["example"].search(text) and not re.search(r"^例えば|misalnya", text):
            nth += 1
            add(i, "example", nth)
        elif any(same(ex, said[i]) >= 0.75 for ex in examples):
            if now != "example":  # penanda "contoh pertama" biasanya sudah membuka bagiannya
                nth += 1
                add(i, "example", nth)
        elif any(p and p in said[i] for p in similar) and now != "compare":
            add(i, "compare", 1)
        elif _CUES["points"].search(text) and now != "compare" and (now != "points" or s["start"] - out[-1]["start"] > 8):
            add(i, "points")
        elif _CUES["pattern"].search(text) and now in ("opening", "intro"):
            add(i, "pattern")
        elif now == "opening" and re.search(r"今日の|文法|きょうの|\bhari ini\b|\btoday\b", text, re.I) and not re.search(r"一緒に|bersama|together", text):
            add(i, "intro")
    return out


def build(source: dict, segments: list[dict], scripts: list[list[dict]], lang: str, exact: bool = False) -> tuple[list[dict], list[dict], list[dict] | None]:
    """(bagian, teks, naskah yang dibacakan video atau None)."""
    if not segments:
        return [_scene(0, "intro")], [], None
    for script in scripts:
        if hit := from_script(script, segments, lang, exact):
            scenes, captions = hit
            scenes[0]["start"] = 0.0
            return scenes, captions, script
    scenes = from_cues(source, segments, lang)
    scenes[0]["start"] = 0.0
    return scenes, [dict(s) for s in segments], None


def repeated(text: str, official: str) -> bool:
    """Ucapan salam tetap yang tersendat atau terulang, mis. "最後、最後まで、よく頑、頑張りましたね"."""
    said = norm(text)
    want = [n for n in map(norm, sentences(official)) if same(n, said) >= 0.8]
    return bool(want) and len(said) >= sum(map(len, want)) * 1.08


def retime(scenes: list[dict], captions: list[dict], fixes: list[dict], timeline: list[dict]) -> tuple[list[dict], list[dict]]:
    """Bagian dan kalimat dipindah ke waktu video hasil perbaikan. Kalimat yang dipotong hilang, begitu juga bagian yang
    semua kalimatnya dipotong."""
    def at(t: float) -> float:
        p = next((p for p in timeline if t < p["end"]), timeline[-1])
        return round(p["at"] + min(1.0, max(0.0, t - p["start"]) / max(0.001, p["end"] - p["start"])) * p["length"], 2)

    by = {f["line"]: f for f in fixes}
    spot = {p["line"]: p for p in timeline if p["line"] is not None}
    owner = [None if c.get("note") else part_of(scenes, c) for c in captions]
    gone = {captions[i]["start"] for i, f in by.items() if f["action"] in ("cut", "drop")}
    out = []
    for i, c in enumerate(captions):
        f = by.get(i)
        if c.get("note") and c["start"] in gone:
            continue  # catatan materi ikut hilang bersama kalimat yang dibahasnya
        if f is None:
            out.append({**c, "start": at(c["start"]), "end": at(c["end"])})
        elif f["action"] == "voice":
            p = spot[i]
            out.append({**c, "text": f["text"], "start": round(p["at"], 2), "end": round(p["at"] + p["length"], 2)})
    cut = {i for i, f in by.items() if f["action"] in ("cut", "drop")}
    kept = []
    for n, s in enumerate(scenes):
        mine = [i for i, o in enumerate(owner) if o == n]
        if mine and all(i in cut for i in mine):
            continue
        first = next((i for i in mine if i not in cut), None)
        # Papan berganti bersama kalimat pertamanya bila memang begitu sebelumnya
        lead = first is not None and first == mine[0] and first in spot and abs(captions[first]["start"] - s["start"]) < 0.6
        kept.append({**s, "start": round(spot[first]["at"], 2) if lead else at(s["start"]), "checked": s.get("checked", False) and not any(i in by for i in mine)})
    if kept:
        kept[0]["start"] = 0.0
    return kept, out


def part_of(scenes: list[dict], c: dict) -> int:
    """Kalimat milik bagian yang sedang tampil di tengah ucapannya. Rumus yang sama dipakai pemutar (explainer-videos.ts)."""
    mid = (c["start"] + c["end"]) / 2
    return max((i for i, s in enumerate(scenes) if s["start"] <= mid), default=0)


def compare(scenes: list[dict], captions: list[dict], heard: list[dict], lang: str) -> list[dict]:
    """Untuk tiap bagian: berapa persen teks papan sama dengan yang terdengar, dilihat dari dua arah.

    Tepi bagian diberi kelonggaran karena waktu hasil dengar mesin bisa meleset sekitar satu detik."""
    captions = [c for c in captions if not c.get("note")]  # catatan materi memang tidak diucapkan persis
    chars: list[tuple[float, str]] = []
    for s in heard:
        t = norm(s["text"], lang)
        chars += [(s["start"] + (s["end"] - s["start"]) * i / max(1, len(t)), ch) for i, ch in enumerate(t)]
    shown = [(c, norm(c["text"], lang)) for c in captions]
    out = []
    for i, sc in enumerate(scenes):
        end = scenes[i + 1]["start"] if i + 1 < len(scenes) else float("inf")
        mine = "".join(t for c, t in shown if part_of(scenes, c) == i)
        near = "".join(t for c, t in shown if c["end"] > sc["start"] - 2 and c["start"] < end + 2)
        wide = "".join(ch for at, ch in chars if sc["start"] - 2 <= at <= end + 2)
        core = "".join(ch for at, ch in chars if sc["start"] + 0.5 <= at < end - 0.5)
        text = " ".join(h["text"].strip() for h in heard if part_of(scenes, h) == i)
        scores = [same(a, b) for a, b in ((mine, wide), (core, near)) if len(a) >= 3]
        out.append({"score": round(min(scores) * 100) if scores else None, "heard": text})
    return out
