"""Tulisan smartboard dan ucapan Sensei dari satu daftar yang sama (docs/217, user 2026-12-30).

Daftarnya disusun dari data materi, tanpa AI, dengan isi yang sama dengan papan 形 di Smart Classroom: arti, kegunaan, rumus, tiga
contoh, dan コツ. AI hanya merangkai kalimat di antaranya. Setiap baris diperiksa: yang belum diucapkan ditambahkan ke naskah, dan
papan video hanya memuat baris yang benar-benar diucapkan. Jadi keduanya tidak bisa berbeda isi."""
import re

from app.services import speech
from app.services.video_board import japanese, norm, same, sentences

USES, EXAMPLES, FORMS = 5, 3, 4
SAID = {"meaning": 0.7, "use": 0.7, "example": 0.85, "tip": 0.6}
BRIDGE = 8.0  # detik untuk kalimat pembuka dan penghubung di antara baris papan
# Jenis kata boleh diucapkan dalam bahasa pengantar
_TYPES = (("な形容詞", r"な形容詞|sifat な|sifat na\b|な.?adjective|na.?adjective"), ("い形容詞", r"い形容詞|sifat い|sifat i\b|い.?adjective|i.?adjective"),
          ("名詞", r"名詞|kata benda|nomina|\bnoun"), ("動詞", r"(?<!助)動詞|kata kerja|verba|\bverb"), ("普通形", r"普通形|bentuk biasa|plain form"))
_PLUS = re.compile(r"\s*[＋+]\s*")
_BRACKET = re.compile(r"[（(［\[][^）)］\]]*[）)］\]]")
_KANA = re.compile(r"[ぁ-ゖァ-ヺ一-鿿々ー]+")
_ORDER = ("meaning", "use", "form", "example", "tip")


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _uses(s: dict, lang: str) -> list[str]:
    """Baris penjelasan yang juga tertulis di papan 形. Paragraf dari materi lama dipecah per kalimat."""
    label = {"id": "Penjelasan", "en": "Explanation"}.get(lang)
    text = next((f["text"] for f in s["facts"] if f["label"] == label), "")
    lines = [t for t in map(_clean, text.split("\n")) if t]
    return (sentences(lines[0]) if len(lines) == 1 else lines)[:USES]


def _forms(formation: str | None) -> list[str]:
    text = re.sub(r"[\s／/、,;；]+(?=(?:動詞|[いイなナ]?形容詞|名詞|文)\s*[:：])", "\n", formation or "")
    return [t for t in map(_clean, re.split(r"\n|；|;|\s+/\s+(?=[^/]*[＋+])", text)) if t][:FORMS]


def rows(s: dict, lang: str) -> list[dict]:
    """Isi papan materi ini, berurutan: {role, text, tr}. Bahasa Jepang tidak punya arti dan penjelasan tertulis di datanya."""
    out = []
    if lang != "ja" and (m := _clean(s["meaning"].get(lang, ""))):
        out.append({"role": "meaning", "text": m, "tr": ""})
    out += [{"role": "use", "text": t, "tr": ""} for t in _uses(s, lang)]
    out += [{"role": "form", "text": t, "tr": ""} for t in _forms(s["formation"])]
    out += [{"role": "example", "text": _clean(x["ja"]), "tr": "" if lang == "ja" else _clean(x.get(lang) or "")} for x in s["examples"][:EXAMPLES]]
    if tip := _clean((s.get("tip") or {}).get(lang, "")):
        out.append({"role": "tip", "text": tip, "tr": ""})
    return out


def _stop(text: str) -> str:
    return text if re.search(r"[。！？.!?][」』\"”]?$", text) else f"{text}{'。' if japanese(text[-1:]) else '.'}"


def _say(text: str) -> str:
    """Simbol papan yang tidak bisa diucapkan."""
    text = re.sub(r"[～〜~]", "", re.sub(r"\s*[…]+|\.{3,}", "", text))
    return _clean(re.sub(r"\s*[／/;；]\s*", ", ", text))


def speak(row: dict, lang: str) -> str:
    """Baris papan sebagai ucapan, dengan kata-kata yang sama."""
    role, text = row["role"], row["text"]
    if role == "example":
        return f"{_stop(text)} {_stop(row['tr'])}" if row["tr"] else _stop(text)
    if role == "form":
        plus = {"id": " ditambah ", "en": " plus ", "ja": "に、"}[lang]
        parts = [_say(re.sub(r"[（(［\[）)］\]]", " ", re.sub(r"[:：]", ", ", p))) for p in _PLUS.split(text)]
        return _stop({"id": "Rumusnya, ", "en": "The form is ", "ja": ""}[lang] + plus.join(p for p in parts if p))
    text = _say(text)
    return _stop({"id": f"Artinya, {text}", "en": f"It means {text}"}.get(lang, text) if role == "meaning" else text)


def _windows(said: list[str], size: int) -> list[tuple[int, str]]:
    return [(i, "".join(said[i:i + n])) for i in range(len(said)) for n in range(1, size + 1) if i + n <= len(said)]


def where(row: dict, lines: list[str]) -> int | None:
    """Nomor kalimat yang mulai mengucapkan baris ini, None = tidak diucapkan."""
    role = row["role"]
    if role == "form":
        pieces = [_BRACKET.sub("", p) for p in _PLUS.split(row["text"])]
        kana = [norm(k) for p in pieces[1:] for k in _KANA.findall(re.split(r"[／/]", p)[0])]
        kind = next((pattern for name, pattern in _TYPES if name in row["text"].replace("形容動詞", "な形容詞")), None)
        for i in range(len(lines)):
            near = " ".join(lines[i:i + 3])
            flat = "".join(map(norm, lines[i:i + 3]))
            # Tidak mulai di kalimat yang sama sekali tidak menyebut rumusnya
            if (not kana or all(k in flat for k in kana)) and (not kind or re.search(kind, near, re.I)) and (re.search(kind, lines[i], re.I) if kind else any(k in norm(lines[i]) for k in kana)):
                return i
        return None
    said = [norm(t) for t in lines]
    wants = [n for t in (re.split(r"[／/;；]", row["text"]) if role == "meaning" else [row["text"]]) if (n := norm(_say(t)))]
    best = max(((same(w, text), -len(text), -i) for i, text in _windows(said, 1 if role == "meaning" else 3) for w in wants), default=(0.0, 0, 0))
    return -best[2] if best[0] >= SAID[role] else None


def unsaid(board: list[dict], text: str) -> list[dict]:
    lines = sentences(text)
    return [r for r in board if where(r, lines) is None]


def room(board: list[dict], lang: str, limit: float) -> list[dict]:
    """Baris yang muat di video sependek `limit` detik, yang terpenting didahulukan. Urutan papannya tetap."""
    count: dict[str, int] = {}
    ranked = []
    for i, r in enumerate(board):
        n = count[r["role"]] = count.get(r["role"], 0) + 1
        first = {"meaning": 0, "form": 1, "example": 2 if n == 1 else 4 + 2 * n, "tip": 3, "use": 4 if n == 1 else 5 + 2 * n}[r["role"]]
        ranked.append((first, i))
    left, keep = limit - BRIDGE, set()
    for _, i in sorted(ranked):
        long = speech.seconds(speak(board[i], lang), lang)
        if long <= left:
            left -= long
            keep.add(i)
    return [r for i, r in enumerate(board) if i in keep]


def numbered(board: list[dict]) -> str:
    """Daftar papan untuk AI."""
    name = {"meaning": "ARTI", "use": "使い方", "form": "作り方", "example": "例文", "tip": "コツ"}
    return "\n".join(f"{n}. {name[r['role']]}: {r['text']}{' | ' + r['tr'] if r['tr'] else ''}" for n, r in enumerate(board, 1))


def again(missing: list[str]) -> str:
    return "\n\nNaskah sebelumnya belum mengucapkan tulisan papan berikut. Tulis lagi naskah lengkapnya, dan ucapkan semuanya:\n" + "\n".join(f"- {t}" for t in missing)


_PART = {"meaning": "pattern", "use": "points", "form": "pattern", "example": "example", "tip": "summary"}


def fill(parts: list[dict], board: list[dict], lang: str, examples: list[dict]) -> list[dict]:
    """Baris papan yang belum diucapkan ditambahkan ke bagian yang sesuai, dengan kata-kata yang sama dengan tulisannya."""
    parts = [dict(p) for p in parts]
    order = ("intro", "pattern", "points", "compare", "example", "question", "answer", "summary")
    for r in unsaid(board, " ".join(p["text"] for p in parts)):
        kind, text = _PART[r["role"]], speak(r, lang)
        mine = [i for i, p in enumerate(parts) if p["kind"] == kind]
        if mine and kind != "example":
            p = parts[mine[-1]]
            p["text"] = f"{text} {p['text']}".strip() if kind == "summary" or r["role"] == "meaning" else f"{p['text']} {text}".strip()
            continue
        ref = next((n for n, x in enumerate(examples, 1) if _clean(x["ja"]) == r["text"]), None) if kind == "example" else None
        at = mine[-1] + 1 if mine else next((i for i, p in enumerate(parts) if order.index(p["kind"]) > order.index(kind)), len(parts))
        parts.insert(at, {"kind": kind, "ref": ref, "focus_option": None, "order": [], "text": text})
    return parts


def trim(parts: list[dict], board: list[dict], lang: str, limit: float) -> list[dict]:
    """Naskah yang terlalu panjang dikurangi dari ucapan yang tidak tertulis di papan, supaya isi papan tetap diucapkan semuanya."""
    def text(ps: list[dict]) -> str:
        return " ".join(p["text"] for p in ps)

    def over(ps: list[dict]) -> bool:
        return sum(speech.seconds(p["text"], lang) for p in ps) > limit
    parts, lost = [dict(p) for p in parts], len(unsaid(board, text(parts)))
    if not over(parts):
        return parts

    def keep(ps: list[dict]) -> bool:
        return len(unsaid(board, text(ps))) <= lost
    for kinds in (("compare",), ("question", "answer")):
        for ref in list(dict.fromkeys(p["ref"] for p in parts if p["kind"] in kinds)):  # soal dilepas bersama jawabannya
            less = [p for p in parts if p["kind"] not in kinds or p["ref"] != ref]
            if over(parts) and keep(less):
                parts = less
    for kind in ("points", "example", "pattern", "summary", "intro"):
        for i in [i for i, p in enumerate(parts) if p["kind"] == kind][::-1]:
            lines = sentences(parts[i]["text"])
            for n in range(len(lines) - 1, -1, -1):
                rest = lines[:n] + lines[n + 1:]
                if not rest and kind in ("intro", "summary", "pattern"):
                    break
                less = [{**p, "text": " ".join(rest)} if j == i else p for j, p in enumerate(parts)]
                if over(parts) and keep(less):
                    parts, lines = less, rest
    return [p for p in parts if p["text"]]


_WHEN = re.compile(r"\b(?:saat|ketika|kapan|kepada|when|to whom)\b|とき", re.I)


def lay(s: dict, lang: str, captions: list[dict]) -> list[dict]:
    """Baris papan video dengan detiknya: hanya yang diucapkan. Kosong bila materinya tidak cukup, jadi papan disusun dengan cara lama."""
    board = [r for r in rows(s, lang) if r["role"] != "tip"]  # コツ sudah punya tempat tetap di papan (docs/153)
    lines = [c["text"] for c in captions]
    found = [(r, i) for r in board if (i := where(r, lines)) is not None]
    if lang == "ja" or not {"meaning", "form", "example"} <= {r["role"] for r, _ in found}:
        return []
    out, used = [], set()
    for r, i in found:
        role = r["role"]
        if role == "use":  # 使い方 dan いつ satu baris, selebihnya ポイント
            role = next((k for k in (("when", "text") if _WHEN.search(r["text"]) else ("text", "when")) if k not in used), "points")
            used.add(role)
        out.append({"start": captions[i]["start"], "end": captions[i]["end"], "text": r["text"], "note": True, "role": role, "ai": "said"})
    rank = ("meaning", "text", "when", "form", "example", "points")
    return [{**r, "n": n} for n, r in enumerate(sorted(out, key=lambda r: rank.index(r["role"])))]
