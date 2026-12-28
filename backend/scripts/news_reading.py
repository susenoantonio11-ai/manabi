"""Kalimat dan furigana berita Artikel & Bacaan (docs/177), ditulis ke frontend/src/content/dokkai-news-reading/<revisi>.json.

Topik, judul terjemahan, kata penting, pertanyaan, dan bacaan yang dibetulkan (`readings`, kosong = tanpa furigana) ditulis tangan di berkas itu. Skrip ini hanya
mengisi `sentences`: [paragraf, [[tulisan, bacaan, nomor kata penting atau -1], ...]]. Pemecahan kalimatnya sama dengan /study/reader supaya
terjemahan dari server jatuh di kalimat yang benar. Jalankan dari folder backend: python -m scripts.news_reading
"""
import json
import re
from pathlib import Path

from app.services import furigana
from app.services.study_reader import split_sentences

CONTENT = Path(__file__).resolve().parents[2] / "frontend/src/content"
KANJI = re.compile(f"[{furigana.KANJI}]")
# Tanggal 14, 20, dan 24 dibaca か, tanggal lain di atas 10 dibaca にち
DAYS = {**{n: "か" for n in (2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 20, 24)}, 1: "ついたち"}


def tokens(text: str, readings: dict[str, str], words: list[str]) -> list[list]:
    """Kata penting dan bacaan yang dibetulkan dipotong dulu, supaya furiganya tidak bergeser ke kata sebelahnya."""
    fixed = {w: None for w in words} | readings
    cut = re.compile("|".join(["(?<=[0-9])日(?!本|目)", *map(re.escape, sorted(fixed, key=len, reverse=True))]))
    out: list[list] = []

    def add(s: str, r: str | None, w: int) -> None:
        if not r and out and not out[-1][1] and out[-1][2] == w:
            out[-1][0] += s
        else:
            out.append([s, r or "", w])

    def analyse(s: str) -> None:
        for t in furigana.tokens(s):
            # Angka tidak diberi furigana, kecuali 1人 dan 2人
            add(t["s"], None if re.search(r"\d(?!人$)", t["s"]) else t["r"], -1)

    pos = 0
    for m in cut.finditer(text):
        analyse(text[pos:m.start()])
        s = m.group()
        w = words.index(s) if s in words else -1
        if s == "日" and w < 0:
            day = int(re.search(r"\d+$", text[:m.start()]).group())
            add(s, DAYS.get(day, "にち"), -1)
        else:
            for t in furigana._align(s, readings[s]) if readings[s] else [{"s": s, "r": None}]:
                add(t["s"], t["r"], w)
        pos = m.end()
    analyse(text[pos:])
    return out


def build(article: dict, extra: dict) -> list[list]:
    readings = {w["term"]: w["reading"] for w in extra["words"]} | extra["readings"]
    words = [w["term"] for w in extra["words"]]
    return [[s["para"], tokens(s["ja"], readings, words)] for s in split_sentences("\n".join(article["paragraphs"]))]


def main() -> None:
    for path in sorted((CONTENT / "dokkai-news").glob("*.json")):
        article = json.loads(path.read_text("utf-8"))
        target = CONTENT / "dokkai-news-reading" / f"{article['source']['revision']}.json"
        extra = json.loads(target.read_text("utf-8"))
        extra.pop("sentences", None)
        body = json.dumps(extra, ensure_ascii=False, indent=1)[:-2]
        lines = ",\n".join("  " + json.dumps(s, ensure_ascii=False, separators=(",", ":")) for s in build(article, extra))
        target.write_text(f'{body},\n "sentences": [\n{lines}\n ]\n}}\n', "utf-8")
        print(target.name, article["title"])


if __name__ == "__main__":
    main()
