"""Bangun app/data/kanji_origin.json dari hasil fetch_kanji_origin.py (Wiktionary "Glyph origin", CC BY-SA 4.0).

    python -m scripts.data_build.fetch_kanji_origin <chars.txt> /tmp/origin_raw.json
    python -m scripts.data_build.build_kanji_origin /tmp/origin_raw.json 2026-12-21

Teks tidak diubah isinya. Baris catatan kaki ("• ^ …") dipindah ke `refs`. Kanji tanpa bagian Glyph origin
tidak dimasukkan (UI menampilkan status kosong yang jujur).
"""
import json
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "app" / "data" / "kanji_origin.json"


def split(text: str) -> tuple[str, list[str]]:
    body, refs = [], []
    for line in text.split("\n"):
        (refs if line.startswith("• ^") else body).append(line[2:].strip() if line.startswith("• ^") else line)
    return "\n".join(body).strip(), refs


def main(raw_path: str, retrieved_on: str) -> None:
    raw = json.loads(Path(raw_path).read_text(encoding="utf-8"))
    entries: dict[str, dict] = {}
    for ch, r in raw.items():
        e: dict = {}
        refs: list[str] = []
        if r.get("text"):
            text, rf = split(r["text"])
            if text:
                e["main"] = {"text": text, "section": r["section"], "rev": r["rev"]}
            refs += rf
        v = r.get("variant")
        if v and v.get("text"):
            text, rf = split(v["text"])
            if text:
                e["variant"] = {"char": v["char"], "text": text, "section": v["section"], "rev": v["rev"]}
            refs += rf
        if e:
            if refs:
                e["refs"] = list(dict.fromkeys(refs))
            entries[ch] = e
    meta = {"source": "English Wiktionary, section \"Glyph origin\"", "url": "https://en.wiktionary.org",
            "license": "CC BY-SA 4.0", "retrieved_on": retrieved_on,
            "method": "REST page HTML per kanji, text of <p>/<li> in the Glyph origin section; tables, "
                      "historical-form boxes and nested sections removed; footnotes moved to refs."}
    OUT.write_text(json.dumps({"meta": meta, "entries": entries}, ensure_ascii=False, separators=(",", ":")) + "\n",
                   encoding="utf-8")
    print(f"{len(entries)} kanji dengan asal-usul dari {len(raw)} -> {OUT}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
