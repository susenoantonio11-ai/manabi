"""Berkas tambahan berita Artikel & Bacaan (docs/177) harus selalu cocok dengan teks berita aslinya dan dengan nomor kalimat server."""
import json
from pathlib import Path

import pytest

from app.services.study_reader import split_sentences

CONTENT = Path(__file__).resolve().parents[2] / "frontend" / "src" / "content"
NEWS = {str(n["source"]["revision"]): n for n in (json.loads(p.read_text()) for p in (CONTENT / "dokkai-news").glob("*.json"))}


def test_every_article_has_its_reading_file():
    assert NEWS and {p.stem for p in (CONTENT / "dokkai-news-reading").glob("*.json")} == set(NEWS)


@pytest.mark.parametrize("revision", sorted(NEWS))
def test_reading_file_follows_the_article(revision):
    news = NEWS[revision]
    extra = json.loads((CONTENT / "dokkai-news-reading" / f"{revision}.json").read_text())
    texts = ["".join(t[0] for t in tokens) for _, tokens in extra["sentences"]]
    for i, paragraph in enumerate(news["paragraphs"]):
        assert "".join(t for t, (p, _) in zip(texts, extra["sentences"], strict=True) if p == i) == paragraph
    # Arti kalimat dipasangkan menurut nomor, jadi pembagiannya harus sama dengan server
    assert [t.strip() for t in texts] == [s["ja"].strip() for s in split_sentences("\n".join(news["paragraphs"]))]
    for q in extra["questions"]:
        assert all(q["ja"] in texts[i] for i in q["at"][:1]), q["tag"]
        assert set(q["q"]) == {"id", "en", "ja"} and all(q["q"].values())
    shown = {t[2] for _, tokens in extra["sentences"] for t in tokens}
    for i, w in enumerate(extra["words"]):
        assert i in shown and any(w["term"] in t for t in texts), w["term"]
        assert w["reading"] and w["id"] and w["en"]
