"""Opening dan penutup TETAP マナビ先生 (user 2026-12-22, permanen): selalu ada di setiap video pembahasan.

Tidak ditulis AI, tidak disimpan di naskah, jadi tidak bisa diedit atau terhapus di Add Material. Ucapannya selalu
bahasa Jepang, terjemahannya hanya teks di bawahnya. Teks Jepang dari user, hanya salah ketik tanda baca yang dirapikan."""
import re
from functools import lru_cache

from app.services import furigana

FIXED = ("opening", "closing")
OPENING = {
    "ja": "皆さん、こんにちは！マナビ先生です。今日もマナビ日本語スクールへようこそ。皆さん、マナビ先生が一つ一つ、丁寧に、分かりやすく説明していきます。"
          "分からないことがあったら、いつでも遠慮なく質問してくださいね。それでは！今日も一緒に日本語を勉強していきましょう。",
    "id": "Halo semuanya! Saya Manabi Sensei. Selamat datang kembali di Manabi Japanese School. Manabi Sensei akan menjelaskan "
          "semuanya satu per satu dengan teliti dan mudah dipahami. Kalau ada yang belum jelas, jangan ragu untuk bertanya kapan saja, ya. "
          "Baik! Hari ini pun mari kita belajar bahasa Jepang bersama.",
    "en": "Hello, everyone! I am Manabi Sensei. Welcome back to Manabi Japanese School. Manabi Sensei will explain everything "
          "step by step, carefully and clearly. If anything is unclear, please feel free to ask at any time. "
          "All right! Let's study Japanese together again today.",
}
CLOSING = {
    "ja": "皆さん、今日の授業はここまでです。今日は最後までよく頑張りましたね！また次の授業で会いましょう！今日もありがとうございました。お疲れ様でした！",
    "id": "Semuanya, pelajaran hari ini sampai di sini. Hari ini kalian sudah berusaha dengan baik sampai akhir! "
          "Sampai jumpa di pelajaran berikutnya! Terima kasih untuk hari ini. Kerja bagus!",
    "en": "Everyone, that is all for today's lesson. You worked hard right to the end today! "
          "See you in the next lesson! Thank you again for today. Well done!",
}


@lru_cache(maxsize=2)
def fixed(kind: str) -> dict:
    say = OPENING if kind == "opening" else CLOSING
    try:
        tokens = furigana.tokens(say["ja"])
    except Exception:  # noqa: BLE001 - tanpa furigana teks tetap tampil
        tokens = [{"s": say["ja"], "r": None}]
    return {"kind": kind, "ref": None, "focus_option": None, "order": [], "points": [], "say": say, "say_tokens": tokens}


def framed(scenes: list[dict]) -> list[dict]:
    """Adegan yang diputar: opening, isi naskah, penutup."""
    return [fixed("opening"), *body(scenes), fixed("closing")]


# Salam yang terlanjur ditulis di dalam naskah (AI lama atau ditempel tangan) dibuang supaya tidak terucap dua kali
_END = r"[^。！？.!?]*[。！？.!?]\s*"
_CLOSE = re.compile(r"(?:皆さん、?\s*)?今日の授業はここまで" + _END +
                    r"(?:[^。！？.!?]*(?:最後まで|次の授業で|ありがとうございました|お疲れ様)" + _END + ")*")
_OPEN = re.compile(r"皆さん、?\s*こんにちは" + _END +
                   r"(?:[^。！？.!?]*(?:マナビ先生|ようこそ|遠慮なく質問|それでは|勉強していきましょう)" + _END + ")*")
_NAME = r"(?:マナビ先生|Manabi Sensei)"
_HELLO = {
    "ja": re.compile(rf"^(?:(?:皆さん|みなさん)、?)?こんにちは[。！、]\s*(?:{_NAME}です[。！]\s*)?"),
    "id": re.compile(rf"^(?:Halo|Hai)(?:,? (?:semua|semuanya|teman-teman))?[,.!]\s*(?:(?:aku|saya) {_NAME}[,.!]\s*)?", re.I),
    "en": re.compile(rf"^(?:Hello|Hi)(?:,? (?:everyone|all|there))?[,.!]\s*(?:(?:I'm|I am|this is) {_NAME}[,.!]\s*)?", re.I),
}


def body(scenes: list[dict]) -> list[dict]:
    """Isi naskah tanpa salam pembuka dan penutup buatan."""
    out = []
    for s in scenes:
        if s["kind"] in FIXED:
            continue
        say = dict(s["say"])
        for lang, text in say.items():
            new = _CLOSE.sub("", _OPEN.sub("", text or "")).strip()
            if s["kind"] == "intro" and lang in _HELLO:
                new = _HELLO[lang].sub("", new).strip()
                new = new[:1].upper() + new[1:]
            say[lang] = new or text
        if say == s["say"]:
            out.append(s)
            continue
        tokens = s.get("say_tokens") or []
        if say.get("ja") != s["say"].get("ja"):
            try:
                tokens = furigana.tokens(say["ja"])
            except Exception:  # noqa: BLE001
                tokens = [{"s": say["ja"], "r": None}]
        out.append({**s, "say": say, "say_tokens": tokens})
    return out
