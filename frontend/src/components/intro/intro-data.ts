/**
 * Isi Jepang halaman dan kelas Introduce to Japanese (docs/117). Semua dibuat MANABI. Terjemahan dan penjelasannya di
 * intro-text.ts dengan urutan yang sama. Suaranya satu berkas (/public/intro), awal dan lamanya di intro-sound.json.
 * Goresan: KanjiVG (CC BY-SA 3.0), dibulatkan satu desimal, sama dengan data di /public/kanjivg.
 */
import { HIRAGANA_LESSONS, LETTER_LESSONS, toKatakana, type Kana, type Script } from "@/lib/intro-curriculum";
import STROKES from "./kana-strokes.json";

export const strokesOf = (c: string): string[] => (STROKES as Record<string, string[]>)[c] ?? [];

export const LESSONS = LETTER_LESSONS;
const KANA = new Map(LESSONS.flatMap((l) => l.rows.flat()).map((x) => [x.kana, x.romaji]));
export const romajiOf = (kana: string) => KANA.get(kana) ?? "";

/** Huruf-huruf satu kata: huruf kecil ikut huruf di depannya, jadi きょう = きょ, う. */
export const syllables = (word: string) => word.match(/[^\s][ゃゅょャュョァィゥェォ]?/g) ?? [];
/** Huruf yang bentuknya mirip, sama dengan daftar di buku. */
const SIMILAR = "あおめ いこりに うらつ えんそ さきち たなに ぬめね ねれわ るろら はほけま まよもは すむお くへし しつも てとそ をちと かやせ せさや ふらや みぬゆ ゆあわ のめあ シツソン ソンノリ クケタワ スヌフマ ナメチテ コユロヨ フラワヲ ウワラフ チテナ アマヤム サセナ キオモ ホオネ トイナ ハヘル レルノ ミシニ エニコ カヤセ ヒセモ ニコエ イトソ".split(" ");
/** n huruf pengecoh: yang mirip dulu, lalu yang lain. Tidak pernah huruf yang bunyinya sama. */
export function lookAlikes(kana: string, pool: Kana[], n: number): string[] {
  const own = romajiOf(kana);
  const near = SIMILAR.filter((x) => x[0] === kana).join("").slice(1);
  const rest = shuffle(pool.filter((x) => x.kana !== kana && x.romaji !== own && x.romaji !== "-").map((x) => x.kana));
  return [...new Set([...rest.filter((x) => near.includes(x)), ...rest.filter((x) => x.length === kana.length), ...rest])].slice(0, n);
}
/** Romaji Hepburn satu kata kana, bunyi panjang memakai garis di atas: きょう = kyō. */
export function romajiFor(word: string): string {
  let out = "";
  let double = false;
  for (const x of word.match(/[^\s][ゃゅょャュョァィゥェォ]?|\s/g) ?? []) {
    if (x === "っ" || x === "ッ") double = true;
    else if (x === "ー") out = out.replace(/([aiueo])$/, (v) => LONG[v]);
    else {
      const r = x === " " ? " " : x === "を" ? " o" : (KANA.get(x) ?? [...x].map((c) => KANA.get(c) ?? c).join(""));
      out += double ? (r.startsWith("ch") ? "t" : r[0]) + r : r;
      double = false;
    }
  }
  return out.replace(/ou|oo/g, "ō").replace(/uu/g, "ū").replace(/aa/g, "ā");
}
const LONG: Record<string, string> = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };

/** Pertemuan tempat satu huruf dipelajari. Huruf kecil ゃ dipelajari bersama きゃ. */
const taughtAt = (c: string) => HIRAGANA_LESSONS.find((l) => l.rows.flat().some((x) => x.kana.includes(c)))!.number;
/** Delapan toko: tulisan, bacaan, dan pertemuan tempat tiap hurufnya dipelajari. Gambarnya di intro-street-art.tsx. */
export const SHOPS = [
  { word: "すし", romaji: "sushi", band: "#1c3f73", wall: "#d9e6f4" },
  { word: "さかな", romaji: "sakana", band: "#1f5f46", wall: "#fffaf0" },
  { word: "はなや", romaji: "hanaya", band: "#cf6a4a", wall: "#f6e0d3" },
  { word: "くすり", romaji: "kusuri", band: "#fff", wall: "#e3eee8" },
  { word: "ほん", romaji: "hon", band: "#c71925", wall: "#f5ecd7" },
  { word: "そば", romaji: "soba", band: "#1c3f73", wall: "#efe3c6" },
  { word: "てんぷら", romaji: "tenpura", band: "#f3c94e", wall: "#fffaf0" },
  { word: "おちゃ", romaji: "ocha", band: "#1f5f46", wall: "#d9e6f4" },
].map((s) => ({ ...s, lessons: [...s.word].map(taughtAt) }));
export const opensAt = (shop: (typeof SHOPS)[number]) => Math.max(...shop.lessons);
/** Tanpa catatan siswa, jalan ditampilkan seperti setelah pertemuan ini. */
export const SAMPLE_LESSON = 8;

/** Baris か untuk contoh di halaman utama. */
export const DEMO_ROW: Kana[] = HIRAGANA_LESSONS[1].rows[0];
export const VOWELS: Kana[] = HIRAGANA_LESSONS[0].rows[0];
export const FIRST_WORDS = [
  { word: "かお", romaji: "kao", id: "wajah", en: "face" },
  { word: "えき", romaji: "eki", id: "stasiun", en: "station" },
  { word: "こえ", romaji: "koe", id: "suara", en: "voice" },
  { word: "いけ", romaji: "ike", id: "kolam", en: "pond" },
  { word: "あき", romaji: "aki", id: "musim gugur", en: "autumn" },
];

/** Pasangan kata yang hanya beda satu ketukan. extra = kotak yang menjadi pembeda. */
export const BEATS: { a: [kana: string, romaji: string, clip: string]; b: [kana: string, romaji: string, clip: string]; extra: number }[] = [
  { a: ["おばさん", "obasan", "p0a"], b: ["おばあさん", "obāsan", "p0b"], extra: 2 },
  { a: ["きて", "kite", "p1a"], b: ["きって", "kitte", "p1b"], extra: 1 },
  { a: ["ゆき", "yuki", "p2a"], b: ["ゆうき", "yūki", "p2b"], extra: 1 },
];

export const GREETINGS: { ja: string; romaji: string; clip: string }[] = [
  { ja: "おはようございます。", romaji: "Ohayō gozaimasu", clip: "s0" },
  { ja: "はじめまして。", romaji: "Hajimemashite", clip: "s3" },
  { ja: "すみません。", romaji: "Sumimasen", clip: "s2" },
  { ja: "ありがとうございます。", romaji: "Arigatō gozaimasu", clip: "s1" },
  { ja: "いただきます。", romaji: "Itadakimasu", clip: "s4" },
];

/** Contoh nama yang ucapannya sudah direkam utuh, urut dengan suara n0 sampai n4. */
export const SAMPLE_NAMES = ["Siti", "Budi", "Dewi", "Ayu", "Rizki"];

/** Huruf mirip. mark = letak pembedanya (putus-putus di huruf pertama, penuh di huruf kedua). Penjelasan: pairs di intro-text.ts. */
export const PAIRS = [
  { id: "sa-ki", kana: ["さ", "き"], mark: [48, 47, 17] },
  { id: "me-nu", kana: ["め", "ぬ"], mark: [80, 80, 17] },
  { id: "ha-ho", kana: ["は", "ほ"], mark: [66, 23, 17] },
  { id: "a-o", kana: ["あ", "お"], mark: [79, 28, 15] },
  { id: "wa-ne", kana: ["わ", "ね"], mark: [84, 80, 16] },
  { id: "ro-ru", kana: ["ろ", "る"], mark: [55, 84, 16] },
  { id: "chi-sa", kana: ["ち", "さ"], mark: null },
  { id: "i-ri", kana: ["い", "り"], mark: null },
  { id: "shi-tsu", kana: ["シ", "ツ"], mark: null },
  { id: "so-n", kana: ["ソ", "ン"], mark: null },
  { id: "ku-ta", kana: ["ク", "タ"], mark: [56, 58, 15] },
  { id: "u-wa", kana: ["ワ", "ウ"], mark: [54, 18, 13] },
] as const;
export type PairId = (typeof PAIRS)[number]["id"];

/** Tabel 46 huruf dasar: kolom = baris bunyi, isi kolom = a i u e o. */
const TABLE = "あいうえお かきくけこ さしすせそ たちつてと なにぬねの はひふへほ まみむめも や゜ゆ゜よ らりるれろ わ゜を゜ん".split(" ");
const cells = TABLE.flatMap((col, x) => [...col].map((kana, y) => ({ kana, x: x + 1, y: y + 1 }))).filter((c) => c.kana !== "゜");
export const BASE_TABLE: Record<Script, typeof cells> = { hiragana: cells, katakana: cells.map((c) => ({ ...c, kana: toKatakana(c.kana) })) };
/** Contoh siswa untuk tabel dan huruf yang diulang, selalu ditandai contoh. */
export const SAMPLE_REVIEW = ["さ", "き", "ぬ", "ほ"];
export const SAMPLE_UNSEEN = [..."らりるれろわをん"];

export function shuffle<T>(xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Huruf dengan bacaan kembar (じ dan ぢ = ji) hanya dipakai satu, supaya pilihan jawaban tidak ganda. Tanda "-" (っ, ー) tidak punya bacaan sendiri. */
export const uniqueSounds = (kana: Kana[]) => kana.filter((x, i) => x.romaji !== "-" && kana.findIndex((y) => y.romaji === x.romaji) === i);
