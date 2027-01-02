"""Mencari satu pola grammar di dalam kalimat soal (docs/128).

Nama pola di Grammar Library dan daftar pola ("～たばかりだ", "をものともせず（に）", "～ば～ほど") diubah menjadi pola pencarian
yang mengenali perubahan akhirannya. Pola lain yang lebih panjang di tempat yang sama selalu menang, jadi kalimat dengan
ばかりか tidak pernah ikut menjadi latihan ばかり.
"""
import re
from collections.abc import Iterable
from dataclasses import dataclass
from functools import lru_cache

from app.services import grammar_catalog
from app.services.grammar_norm import normalize

GAP = r"([^。！？!?\n]{1,20}?)"
JA = re.compile(r"[ぁ-ゖァ-ヺー一-鿿々]")
SPLIT = re.compile(r"[/／・]|、(?![^（(]*[)）])")
# Akhiran kata kerja: huruf terakhir bentuk kamus menjadi kelompok huruf yang mungkin menggantikannya
VERB_END = {"う": "うわいえおっ", "く": "くかきけこい", "ぐ": "ぐがぎげごい", "す": "すさしせそ", "つ": "つたちてとっ",
            "ぬ": "ぬなにねのん", "ぶ": "ぶばびべぼん", "む": "むまみめもん", "る": "るらりれろったてなまずよちん"}
# Bentuk sopan dari ～ない: baris あ menjadi baris い (ならない, なりません)
POLITE = dict(zip("わかがさたなばまら", "いきぎしちにびみり", strict=True))
# "べく", "ごとく", dan "なく" bukan kata kerja, jadi く hanya berubah pada kata kerja bantu ini
KU_VERBS = ("いく", "行く", "おく", "置く", "だく", "抜く", "ぬく", "めく")


def clean(text: str | None) -> str:
    """Tanpa spasi, supaya kalimat soal yang ditulis berspasi tetap cocok."""
    return re.sub(r"[\s　]+", "", text or "")


# Pola yang namanya bentuk kata kerja, jadi huruf di depannya ikut berubah (言われる, 読める, 書け). Hanya untuk soal yang ditandai.
_E = "えけげせてねべめれ"
VERB_FORMS = ((re.compile(r"られる[(（].*(?:受身|尊敬)"), "[わかがさたなばまらら]れ[るたてなまばずよ]"),
              (re.compile(r"られる[(（].*可能"), f"[{_E}][るたてなまばずよ]"), (re.compile(r"[(（]命令形[)）]"), f"(?:[ろ{_E}]|い)(?=よ|と|[。！」]|$)"),
              (re.compile(r"たら.*たで"), r"(?:たら|れば)([^。！？!?\n]{1,20}?)で"),
              (re.compile(r"[(（]さ[)）]せる"), "[わかがさたなばまらさ]せ[るたてなまばずよ]"))


def _ending(core: str, loose: bool = False) -> str:
    """Bagian akhir pola sebagai regex. Pola pendek tidak diubah karena mudah salah cocok, kecuali `loose`."""
    if loose and core == "ない":
        return f"(?:な[いかくけさ]|ませ|[{''.join(POLITE)}]ず)"
    if len(core) < 3 and not (loose and len(core) == 2):
        return re.escape(core)
    if len(core) > 4 and core.endswith("です"):
        return _ending(core[:-2]) + "(?:です|でし)?"
    head, last = core[:-1], core[-1]
    if core.endswith("する"):
        return re.escape(core[:-2]) + "(?:する|すれ|し|さ|せ)"
    if core.endswith(("くる", "来る")):
        return re.escape(core[:-2]) + "(?:くる|来る|くれ|き|来|こ)"
    if last == "だ" and head[-1] not in "んい":
        return re.escape(head) + "(?:だ|です|でし|でしょ|じゃ|では|な(?=の|ん))" + ("" if len(head) < 3 and not loose else "?")
    if core.endswith("ない") and len(core) > 3 and core[-3] in POLITE:
        return re.escape(core[:-3]) + f"(?:{core[-3]}な[いかくけさ]|{POLITE[core[-3]]}ませ)"
    if last == "い" and head[-1] in "たなしすくよつどと":
        return re.escape(head) + "[いかくけさ]"
    if last in VERB_END and (last != "く" or core.endswith(KU_VERBS)):
        return re.escape(head) + f"[{VERB_END[last]}]"
    return re.escape(core)


def _regex(name: str, loose: bool = False) -> tuple[str, int] | None:
    """Regex satu nama pola dan panjang intinya. None = tidak ada huruf Jepang yang bisa dicari."""
    s = re.sub(r"[〜~]", "～", clean(name))
    s = re.sub(r"^(?:疑問詞|普通形|辞書形|名詞|動詞)[＋+]", "", s)
    s = re.sub(r"[A-Za-zＡ-Ｚａ-ｚ0-9+＋。、「」『』\[\]【】…]", "", s).strip("～")
    pieces = [p for p in s.split("～") if JA.search(p)]
    if not pieces:
        return None
    out, size = [], 0
    for i, piece in enumerate(pieces):
        plain, optional = "", []
        for part in re.split(r"([(（][^)）]*[)）])", piece):
            if part[:1] in "(（" and part:
                optional.append((len(plain), part[1:-1]))
            else:
                plain += part
        if not plain:
            plain, optional = "".join(o for _, o in optional), []
        size += len(plain)
        last = i == len(pieces) - 1
        if optional:  # bagian dalam kurung boleh tidak ada
            rx, at = "", 0
            for pos, opt in optional:
                rx += re.escape(plain[at:pos]) + f"(?:{re.escape(opt)})?"
                at = pos
            if last and at == len(plain):  # kurungnya di belakang, sering hanya keterangan: ～そうだ（様態）
                pos, opt = optional[-1]
                start = optional[-2][0] if len(optional) > 1 else 0
                rx = "".join(re.escape(plain[a:b]) + f"(?:{re.escape(o)})?" for (b, o), a in zip(optional[:-1], [0, *(p for p, _ in optional)], strict=False))
                rx += _ending(plain[start:], loose) + f"(?:{re.escape(opt)})?"
            else:
                rx += _ending(plain[at:], loose) if last else re.escape(plain[at:])
        else:
            rx = _ending(plain, loose) if last else re.escape(plain)
        if loose and plain.startswith("よう"):  # 勝とう, 飲もう
            rx = "[よおこごそとのぼもろ]" + rx[1:]
        if i == 0 and len(plain) > 1:  # た dan て juga ditulis だ dan で sesudah ん atau い (飲んだばかり)
            rx = re.sub(r"^た", r"(?:た|(?<=[んい])だ)", rx)
            rx = re.sub(r"^て", r"(?:て|(?<=[んい])で)", rx)
        out.append(rx)
    return GAP.join(out), size


@dataclass(frozen=True)
class Pattern:
    keys: frozenset[str]
    regex: re.Pattern[str]
    size: int                     # huruf inti, 1 sampai 2 = hanya dihitung bila menjadi jawaban
    loose: re.Pattern[str]        # lebih longgar, hanya untuk soal yang sudah ditandai untuk pola ini

    @property
    def short(self) -> bool:
        return self.size < 3


def compile_pattern(names: Iterable[str]) -> Pattern | None:
    names = [n for n in names if n]
    keys = {normalize(n) for n in names}
    for e in grammar_catalog.entries():  # tulisan lain yang dianggap pola yang sama
        if keys & set(e.keys):
            names += [e.pattern, *e.keys[1:]]
            keys |= set(e.keys)
    parts = [part for n in names for part in SPLIT.split(n)]
    found = {r for part in parts if (r := _regex(part))}
    if not found:
        return None
    loose = {r for part in parts if (r := _regex(part, loose=True))} | {(rx, 0) for n in names for form, rx in VERB_FORMS if form.search(n)}
    return Pattern(frozenset(keys), _any(found), min(n for _, n in found), _any(loose))


def _any(found: Iterable[tuple[str, int]]) -> re.Pattern[str]:
    """Bentuk terpanjang dicoba lebih dulu."""
    return re.compile("|".join(r for r, _ in sorted(found, key=lambda x: (-x[1], x[0]))))


# Kata biasa yang kebetulan memuat huruf pola pendek: きっかけ bukan ～かける, によろしく bukan によって
WORDS = re.compile(r"きっかけ|(?:出|で|見|追い|[をにと])かけ|よろし")


@lru_cache(maxsize=1)
def _catalog() -> tuple[Pattern, ...]:
    return tuple(p for e in grammar_catalog.entries() if (p := compile_pattern([e.pattern])))


def is_topic(name: str, examples: Iterable[str]) -> bool:
    """Materi yang namanya judul, bukan pola yang bisa dicari di kalimat: 敬語（おいでになる、賜る）, 自動詞と他動詞."""
    base = clean(re.sub(r"[(（][^)）]*[)）]", "", name))
    return not re.search(r"[〜~～]", base) and not any(part and part in clean(x) for x in examples for part in SPLIT.split(base))


class Finder:
    """Mencari satu pola, dengan pola lain dari daftar pola dan Grammar Library sebagai saingannya."""

    def __init__(self, pattern: Pattern, library: Iterable[str] = ()):
        self.pattern = pattern
        others = [*_catalog(), *(p for name in library if (p := compile_pattern([name])))]
        self.rivals = [p for p in others if not p.keys & pattern.keys]

    def find(self, text: str) -> list[tuple[int, int]]:
        spans = [m.span() for m in self.pattern.regex.finditer(text) if m.end() > m.start()]
        if not spans:
            return []
        taken = [m.span() for r in self.rivals if not r.short for m in r.regex.finditer(text)]
        # Kata biasa menang, kecuali kata itu memang seluruhnya bagian dari pola ini (～をきっかけに)
        words = [m.span() for m in WORDS.finditer(text)]
        spans = [s for s in spans if not any(a < s[1] and s[0] < b and not (s[0] <= a and b <= s[1]) for a, b in words)
                 and not any(s == w for w in words)]
        return [s for s in spans if not any(a <= s[0] and s[1] <= b and b - a > s[1] - s[0] or self._grows(s, (a, b), text)
                                            for a, b in taken)]

    def tested(self, text: str, a: int, b: int, *, linked: bool = False) -> tuple[int, int] | None:
        """Tempat pola ini di kalimat bila bagian a sampai b (jawabannya) memang pola itu, bukan hanya berdampingan dengannya.

        Jawabannya harus memuat dua huruf, atau separuh, dari salah satu bagian pola: 来た(ばかり) menguji たばかり, sedangkan
        (来た)ばかり dan 食べている最中に電話が(鳴った) tidak. `linked` = soalnya sudah ditandai untuk pola ini, jadi pola lain
        tidak menjadi saingan.
        """
        spans = None if linked else self.find(text)
        for m in (self.pattern.loose if linked else self.pattern.regex).finditer(text):
            if m.end() == m.start() or spans is not None and m.span() not in spans:
                continue
            gaps = [m.span(i) for i in range(1, m.re.groups + 1) if m.group(i) is not None]
            for x, y in zip([m.start(), *(g[1] for g in gaps)], [*(g[0] for g in gaps), m.end()], strict=True):
                shared = min(y, b) - max(x, a)
                if shared > 0 and (shared >= 2 or 2 * shared >= y - x):
                    return m.span()
        return None

    @staticmethod
    def _grows(span: tuple[int, int], other: tuple[int, int], text: str) -> bool:
        """来たばかりに adalah ばかりに, bukan たばかり: pola lain mulai di dalam pola ini lalu diteruskan partikel penentunya."""
        a, b = other
        return span[0] < a < span[1] and b == span[1] + 1 and text[span[1]] in "にかを"
