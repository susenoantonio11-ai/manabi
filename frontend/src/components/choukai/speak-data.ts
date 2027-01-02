/**
 * Isi Jepang latihan bicara 話す di Daily Conversation Class (docs/249). Percakapannya dibuat MANABI, level hanya perkiraan.
 * Arti dan niat jawabannya di speak-text.ts dengan kunci yang sama. Suaranya di /public/choukai/speak (sumber: NOTICE.md di
 * /public/choukai). Nama リナ ikut terucap di rekamannya, jadi siswa berperan sebagai リナさん.
 */
import type { TalkId } from "./choukai-master-data";
import lessons from "./speak-lessons.json";

export type Who = "s" | "m" | "a" | "r";
export const WHO_JA: Record<Who, string> = { s: "マナビ先生", m: "ミンさん", a: "アンディさん", r: "リナさん" };

/** Lima bagian kelas. Bagian 4 (まとめ) tidak punya ucapan. */
export const PARTS = ["挨拶", "順番", "場面", "自由", "まとめ"] as const;

/** Ucapan teman sekelas atau Sensei: siapa, bagian, kalimat ([漢字|かな], / = pindah kolom kertas), lama suara (detik), berikutnya. */
export type Said = { who: Exclude<Who, "r">; part: number; ja: string; seconds: number; next: string };
/** Giliran siswa: bagian dan dua arah jawaban. knot = simpul percakapan yang dipakai (1 sampai 5, 0 = tidak ada). */
export type Turn = { part: number; options: { ja: string; knot: number; next: string }[] };

export const SAID: Record<string, Said> = {
  s1: { who: "s", part: 0, ja: "[皆|みな]さん、こんにちは。お[元気|げんき]ですか。", seconds: 3.17, next: "t1" },
  s2: { who: "s", part: 0, ja: "[私|わたし]も[元気|げんき]です。ありがとうございます。", seconds: 2.91, next: "s4" },
  s3: { who: "s", part: 0, ja: "そうですか。じゃ、[今日|きょう]はたくさん/[話|はな]しましょう。", seconds: 3.62, next: "s4" },
  s4: { who: "s", part: 1, ja: "[今日|きょう]は[約束|やくそく]をします。ミンさん、アンディさんに/[聞|き]いてください。", seconds: 4.82, next: "m1" },
  m1: { who: "m", part: 1, ja: "アンディさん、[日曜日|にちようび]、[時間|じかん]がありますか。", seconds: 3.73, next: "a1" },
  a1: { who: "a", part: 1, ja: "はい、あります。ミンさんは？", seconds: 3.33, next: "m2" },
  m2: { who: "m", part: 1, ja: "[私|わたし]は、[日曜日|にちようび]は/アルバイトです。", seconds: 3.04, next: "a2" },
  a2: { who: "a", part: 1, ja: "そうですか。リナさんは？ [時間|じかん]がありますか。", seconds: 4.12, next: "t2" },
  a3: { who: "a", part: 1, ja: "[新宿|しんじゅく]はどうですか。[靴|くつ]を[買|か]いたいです。", seconds: 3.45, next: "t3" },
  a4: { who: "a", part: 1, ja: "[土曜日|どようび]ですね。[大丈夫|だいじょうぶ]です。[新宿|しんじゅく]はどうですか。", seconds: 4.64, next: "t3" },
  a5: { who: "a", part: 1, ja: "よかった。じゃ、あとで/[電話|でんわ]してくださいね。", seconds: 3.72, next: "t4" },
  a6: { who: "a", part: 1, ja: "[電車|でんしゃ]で[行|い]きます。じゃ、あとで/[電話|でんわ]してくださいね。", seconds: 4.13, next: "t4" },
  a7: { who: "a", part: 2, ja: "はい、[大丈夫|だいじょうぶ]です。リナさん、[何時|なんじ]に/[会|あ]いましょうか。", seconds: 5.24, next: "t5" },
  a8: { who: "a", part: 2, ja: "あ、すみません。[三時|さんじ]はちょっと……。アルバイトがあります。", seconds: 5.0, next: "t6" },
  a9: { who: "a", part: 2, ja: "[私|わたし]は[四時|よじ]がいいです。でも、[駅|えき]の[前|まえ]は/[人|ひと]が[多|おお]いですよ。", seconds: 5.59, next: "t7" },
  a10: { who: "a", part: 2, ja: "[四時|よじ]、いいですね。じゃ、[四時|よじ]に[駅|えき]の[前|まえ]で。", seconds: 5.07, next: "t8" },
  a11: { who: "a", part: 2, ja: "[三時半|さんじはん]に[終|お]わります。[四時|よじ]に/[駅|えき]の[前|まえ]で/どうですか。", seconds: 4.2, next: "t8" },
  a12: { who: "a", part: 2, ja: "いいですね。じゃ、[四時|よじ]に[本屋|ほんや]の[前|まえ]で。", seconds: 4.14, next: "t8" },
  s5: { who: "s", part: 3, ja: "リナさん、[新宿|しんじゅく]で/[何|なに]をしますか。", seconds: 2.63, next: "t9" },
  s6: { who: "s", part: 3, ja: "[白|しろ]い[靴|くつ]が/[欲|ほ]しいんですね。どうして/[白|しろ]い[靴|くつ]がいいですか。", seconds: 4.03, next: "t10" },
  s7: { who: "s", part: 3, ja: "いいですね。[何|なに]を[食|た]べたいですか。", seconds: 2.63, next: "t11" },
  s8: { who: "s", part: 3, ja: "[私|わたし]は[青|あお]が[好|す]きです。リナさん、よく[話|はな]せましたね。", seconds: 3.99, next: "end" },
  s9: { who: "s", part: 3, ja: "そうですか。いい[靴|くつ]が/あるといいですね。", seconds: 2.78, next: "end" },
  s10: { who: "s", part: 3, ja: "[私|わたし]もラーメンが[好|す]きです。リナさん、よく[話|はな]せましたね。", seconds: 4.16, next: "end" },
  s11: { who: "s", part: 3, ja: "いいですね。おいしい[店|みせ]が/あるといいですね。", seconds: 3.08, next: "end" },
};

export const TURNS: Record<string, Turn> = {
  t1: { part: 0, options: [{ ja: "はい、[元気|げんき]です。[先生|せんせい]は？", knot: 3, next: "s2" }, { ja: "ちょっと[眠|ねむ]いです。", knot: 0, next: "s3" }] },
  t2: { part: 1, options: [{ ja: "はい、あります。どこに[行|い]きますか。", knot: 3, next: "a3" }, { ja: "[日曜日|にちようび]はちょっと……。[土曜日|どようび]はどうですか。", knot: 3, next: "a4" }] },
  t3: { part: 1, options: [{ ja: "いいですね。[私|わたし]も[買|か]い[物|もの]を/したいです。", knot: 2, next: "a5" }, { ja: "[新宿|しんじゅく]、ですか。どうやって[行|い]きますか。", knot: 4, next: "a6" }] },
  t4: { part: 2, options: [{ ja: "もしもし、アンディさん。[今|いま]、いいですか。", knot: 1, next: "a7" }, { ja: "もしもし、リナです。アンディさんですか。", knot: 1, next: "a7" }] },
  t5: { part: 2, options: [{ ja: "[三時|さんじ]に/[駅|えき]の[前|まえ]で/[会|あ]いましょう。", knot: 0, next: "a8" }, { ja: "[駅|えき]の[前|まえ]で/[会|あ]いましょう。[何時|なんじ]がいいですか。", knot: 3, next: "a9" }] },
  t6: { part: 2, options: [{ ja: "じゃ、[四時|よじ]はどうですか。", knot: 3, next: "a10" }, { ja: "アルバイト、ですか。[何時|なんじ]に[終|お]わりますか。", knot: 4, next: "a11" }] },
  t7: { part: 2, options: [{ ja: "じゃ、[本屋|ほんや]の[前|まえ]はどうですか。", knot: 3, next: "a12" }, { ja: "[大丈夫|だいじょうぶ]です。[駅|えき]の[前|まえ]がいいです。", knot: 0, next: "a10" }] },
  t8: { part: 2, options: [{ ja: "はい、わかりました。じゃ、また。", knot: 5, next: "s5" }, { ja: "[四時|よじ]ですね。わかりました。じゃ、また。", knot: 5, next: "s5" }] },
  t9: { part: 3, options: [{ ja: "[靴|くつ]を[買|か]います。[白|しろ]い[靴|くつ]が/[欲|ほ]しいです。", knot: 3, next: "s6" }, { ja: "[友|とも]だちと/ご[飯|はん]を[食|た]べます。", knot: 0, next: "s7" }] },
  t10: { part: 3, options: [{ ja: "かわいいですから。[先生|せんせい]は[何色|なにいろ]が[好|す]きですか。", knot: 3, next: "s8" }, { ja: "[仕事|しごと]で[使|つか]いますから。", knot: 0, next: "s9" }] },
  t11: { part: 3, options: [{ ja: "ラーメンを[食|た]べたいです。[先生|せんせい]は？", knot: 3, next: "s10" }, { ja: "すしを[食|た]べたいです。", knot: 0, next: "s11" }] },
};

export const FIRST = "s1";
/** Rekaman kelas "Di toko", dipakai juga contoh di halaman utama Daily Conversation. */
export const speakSrc = (key: string) => `/choukai/speak/${key}.mp3`;

/** Kesalahan partikel yang diperiksa dari ucapan siswa: pola, kalimat yang benar (* = bagian yang dibetulkan), dan suaranya. */
export const FIXES = [
  { id: "time", test: /[時じ](半|はん)?で.*[会あ]い|(前|まえ)に[会あ]い/, ja: "[三時|さんじ]*に*[駅|えき]の[前|まえ]*で*[会|あ]いましょう。", clip: "f1", seconds: 2.61 },
  { id: "want", test: /を(欲|ほ)しい/, ja: "[白|しろ]い[靴|くつ]*が*[欲|ほ]しいです。", clip: "f2", seconds: 1.6 },
] as const;
export type FixId = (typeof FIXES)[number]["id"];
export type Fix = { id: FixId; test: RegExp; ja: string; clip: string; seconds: number };

/**
 * Satu kelas bicara. Semua kelas memakai susunan percakapan yang sama dengan "Di toko" (siapa berbicara, bagian, dan
 * cabangnya), hanya kalimat dan rekamannya yang berbeda. Kelas selain "Di toko" dibuat docs/design/conversation-speak/kelas.py.
 */
export type Lesson = {
  talk: TalkId | null;
  big: string;
  said: Record<string, Said>;
  turns: Record<string, Turn>;
  fixes: readonly Fix[];
  src: (key: string) => string;
  /** Semua ucapan di satu berkas (kelas bicara dari buku 会話): detik mulai dan lamanya. Tidak ada = satu berkas per ucapan. */
  clips?: Record<string, [number, number]>;
};
type Made = { big: string; said: Record<string, string>; turns: Record<string, string[]>; seconds: Record<string, number> };
const MADE = lessons as unknown as Record<string, Made>;
export function lessonOf(talk: TalkId): Lesson {
  const made = MADE[talk];
  if (!made) return { talk, big: "[約束|やくそく]をする", said: SAID, turns: TURNS, fixes: FIXES, src: speakSrc };
  const said = Object.fromEntries(Object.entries(SAID).map(([k, v]) => [k, { ...v, ja: made.said[k], seconds: made.seconds[k] ?? v.seconds }]));
  const turns = Object.fromEntries(Object.entries(TURNS).map(([k, v]) => [k, { ...v, options: v.options.map((o, i) => ({ ...o, ja: made.turns[k][i] })) }]));
  return { talk, big: made.big, said, turns, fixes: [], src: (key) => `/choukai/speak/${talk}/${key}.mp3` };
}

/** Isi kelas bicara dari paket buku 会話: kalimat, arti, dan potongan suaranya. Susunannya tetap sama dengan "Di toko". */
export type BookSpoken = { big: string; said: Record<string, { ja: string; tr: string; at: [number, number] }>; turns: Record<string, { ja: string; intent: string; tr: string }[]> };
/** Cara baca di buku ditulis 学{がく}, di sini [学|がく]. */
const marked = (s: string) => s.replace(/([一-龯々]+)\{([^}]*)\}/g, "[$1|$2]");
/** null = isinya tidak lengkap. url = alamat berkas suara kelasnya. */
export function bookLesson(b: BookSpoken, url: string): Lesson | null {
  if (!Object.keys(SAID).every((k) => b.said[k]) || !Object.keys(TURNS).every((k) => b.turns[k]?.length === 2)) return null;
  const said = Object.fromEntries(Object.entries(SAID).map(([k, v]) => [k, { ...v, ja: marked(b.said[k].ja), seconds: b.said[k].at[1] }]));
  const turns = Object.fromEntries(Object.entries(TURNS).map(([k, v]) => [k, { ...v, options: v.options.map((o, i) => ({ ...o, ja: marked(b.turns[k][i].ja) })) }]));
  return { talk: null, big: marked(b.big), said, turns, fixes: [], src: () => url, clips: Object.fromEntries(Object.entries(b.said).map(([k, v]) => [k, v.at])) };
}

export type Glyph = { text: string; ruby?: string; mark?: boolean };
/** [漢字|かな] menjadi ruby, *…* menjadi tanda. */
export const glyphs = (s: string): Glyph[] =>
  s
    .split(/(\[[^\]]+\]|\*[^*]+\*)/)
    .filter(Boolean)
    .map((x) => (x[0] === "[" ? { text: x.slice(1, -1).split("|")[0], ruby: x.slice(1, -1).split("|")[1] } : x[0] === "*" ? { text: x.slice(1, -1), mark: true } : { text: x }));
export const plain = (s: string) => s.replace(/[/*]/g, "").replace(/\[([^|\]]+)\|[^\]]+\]/g, "$1");
const kana = (s: string) => s.replace(/[/*]/g, "").replace(/\[[^|\]]+\|([^\]]+)\]/g, "$1");

const bare = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\s、。？！?!.,…・「」]/g, "")
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const pairs = (s: string) => {
  const set = new Set<string>();
  for (let i = 0; i + 1 < s.length; i++) set.add(s.slice(i, i + 2));
  return set;
};
/** Kemiripan dua tulisan, 0 sampai 1 (pasangan huruf yang sama). */
function alike(a: string, b: string) {
  const x = pairs(bare(a));
  const y = pairs(bare(b));
  if (!x.size || !y.size) return 0;
  let same = 0;
  for (const p of x) if (y.has(p)) same += 1;
  return (2 * same) / (x.size + y.size);
}
/** Ucapan paling mirip dengan arah jawaban yang mana. null = tidak cukup mirip dengan keduanya. */
export function matchTurn(heard: string, turn: Turn): number | null {
  const score = turn.options.map((o) => Math.max(alike(heard, plain(o.ja)), alike(heard, kana(o.ja))));
  const best = score[0] >= score[1] ? 0 : 1;
  const same = turn.options[0].next === turn.options[1].next;
  return score[best] >= 0.34 && (same || score[best] - score[1 - best] >= 0.08) ? best : null;
}
export const fixesIn = (fixes: readonly Fix[], said: string): FixId[] => fixes.filter((f) => f.test.test(said.normalize("NFKC").replace(/\s/g, ""))).map((f) => f.id);
