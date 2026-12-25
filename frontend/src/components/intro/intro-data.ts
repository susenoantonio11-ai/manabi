/**
 * Isi Jepang halaman dan kelas Introduce to Japanese (docs/117). Semua dibuat MANABI. Terjemahan dan penjelasannya di
 * intro-text.ts dengan urutan yang sama. Suaranya satu berkas (/public/intro), awal dan lamanya di intro-sound.json.
 * Goresan: KanjiVG (CC BY-SA 3.0), dibulatkan satu desimal, sama dengan data di /public/kanjivg.
 */
import { HIRAGANA_LESSONS, KATAKANA_LESSONS, toKatakana, type ClassLesson, type Kana } from "@/lib/intro-curriculum";
import STROKES from "./kana-strokes.json";

export const strokesOf = (c: string): string[] => (STROKES as Record<string, string[]>)[c] ?? [];

export const LESSONS: ClassLesson[] = [...HIRAGANA_LESSONS, ...KATAKANA_LESSONS];
const KANA = new Map(LESSONS.flatMap((l) => l.rows.flat()).map((x) => [x.kana, x.romaji]));
export const romajiOf = (kana: string) => KANA.get(kana) ?? "";

/** Delapan toko: tulisan, bacaan, dan pertemuan tempat tiap hurufnya dipelajari. Gambarnya di intro-street-art.tsx. */
export const SHOPS: { word: string; romaji: string; lessons: number[]; band: string; wall: string }[] = [
  { word: "すし", romaji: "sushi", lessons: [2, 2], band: "#1c3f73", wall: "#d9e6f4" },
  { word: "さかな", romaji: "sakana", lessons: [2, 1, 4], band: "#1f5f46", wall: "#fffaf0" },
  { word: "はなや", romaji: "hanaya", lessons: [5, 4, 7], band: "#cf6a4a", wall: "#f6e0d3" },
  { word: "くすり", romaji: "kusuri", lessons: [1, 2, 8], band: "#fff", wall: "#e3eee8" },
  { word: "ほん", romaji: "hon", lessons: [5, 9], band: "#c71925", wall: "#f5ecd7" },
  { word: "そば", romaji: "soba", lessons: [2, 10], band: "#1c3f73", wall: "#efe3c6" },
  { word: "てんぷら", romaji: "tenpura", lessons: [3, 9, 11, 8], band: "#f3c94e", wall: "#fffaf0" },
  { word: "おちゃ", romaji: "ocha", lessons: [1, 12, 12], band: "#1f5f46", wall: "#d9e6f4" },
];
export const opensAt = (shop: (typeof SHOPS)[number]) => Math.max(...shop.lessons);
/** Tanpa catatan siswa, jalan ditampilkan seperti setelah pertemuan ini. */
export const SAMPLE_LESSON = 7;

/** Baris か untuk contoh di halaman utama. */
export const DEMO_ROW: Kana[] = HIRAGANA_LESSONS[0].rows[1];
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
export type Script = "hiragana" | "katakana";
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
/** Huruf dengan bacaan kembar (じ dan ぢ = ji) hanya dipakai satu, supaya pilihan jawaban tidak ganda. */
export const uniqueSounds = (kana: Kana[]) => kana.filter((x, i) => kana.findIndex((y) => y.romaji === x.romaji) === i);
