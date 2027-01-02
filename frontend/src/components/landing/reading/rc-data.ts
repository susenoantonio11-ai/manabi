import { lessonById } from "@/components/reading/reading-lessons";

/**
 * Data tetap halaman Reading Master Class (docs/253). Isi bacaannya sama dengan kelasnya (reading-lessons.ts), di sini hanya ditambah
 * cara baca: {漢字|かな}. e2e/reading-landing.mjs menjaga bunyinya tetap sama.
 */
export type PaperKind = "gomi" | "slip" | "drug" | "mail" | "news";
/** answer = baris yang menjawab, urutannya sama dengan READING_MASTER_TEXT.papers. */
export const SHEETS: { lesson: string; level: number; kind: PaperKind; answer: number; lines: string[] }[] = [
  { lesson: "n5-1", level: 5, kind: "gomi", answer: 2, lines: ["{月曜日|げつようび}と{木曜日|もくようび}　もえるゴミ", "{水曜日|すいようび}　びん・かん", "{金曜日|きんようび}　ペットボトル", "{朝|あさ}{八時|はちじ}までに{出|だ}してください。"] },
  { lesson: "n4-1", level: 4, kind: "slip", answer: 3, lines: ["{荷物|にもつ}を{届|とど}けに{来|き}ましたが、お{留守|るす}でした。", "{荷物|にもつ}は{本|ほん}が{一箱|ひとはこ}です。", "もう{一度|いちど}{届|とど}けてほしい{方|かた}は、{電話|でんわ}をください。", "{店|みせ}に{取|と}りに{来|く}る{方|かた}は、{午後|ごご}{八時|はちじ}までに{来|き}てください。", "{荷物|にもつ}は{七日間|なのかかん}{預|あず}かります。"] },
  { lesson: "n3-1", level: 3, kind: "drug", answer: 1, lines: ["{一日|いちにち}{三回|さんかい}、{食後|しょくご}に{一|ひと}つ{飲|の}んでください。", "{眠|ねむ}くなることがあるので、{飲|の}んだ{後|あと}は{車|くるま}を{運転|うんてん}しないでください。", "{飲|の}み{忘|わす}れても、{一度|いちど}に{二回分|にかいぶん}を{飲|の}まないでください。", "{気|き}になることがあれば、{薬局|やっきょく}に{相談|そうだん}してください。"] },
  // N2 dan N1 tanpa cara baca, seperti email dan koran yang sebenarnya
  ...([["n2-1", 2, "mail", 4], ["n1-1", 1, "news", 2]] as const).map(([lesson, level, kind, answer]) => ({ lesson, level, kind, answer, lines: lessonById(lesson)!.lines.map(([x]) => x.replace(/\[\*?|[\]{}]/g, "")) })),
];

/** Cerita contoh lima langkah. [tanda, teks] = bagian yang disorot: 0 sampai 3 = kata kunci, sisanya pilihan kata tunjuk. */
export const TALE = lessonById("n4-3")!;
export type Mark = "0" | "1" | "2" | "3" | "station" | "staff" | "umbrella" | "rain" | "sore";
export const TALE_LINES: (string | [Mark, string])[][] = [
  ["きのう、", ["station", "{駅|えき}"], "で{黒|くろ}いかさを", ["0", "{拾|ひろ}いました"], "。"],
  ["だれのかさかわからないので、", ["staff", "{駅員|えきいん}さん"], "に", ["1", "{渡|わた}しました"], "。"],
  ["すると、{駅員|えきいん}さんは{笑|わら}って「この", ["umbrella", "かさ"], "は、もう{三回目|さんかいめ}ですよ」と{言|い}いました。"],
  [["2", "{持|も}ち{主|ぬし}"], "は、", ["rain", "{雨|あめ}"], "がやむと、いつも", ["sore", "それ"], "を", ["3", "{忘|わす}れて"], "しまうそうです。"],
];
export const POINTS: [Mark, string][] = [["station", "{駅|えき}"], ["umbrella", "かさ"], ["staff", "{駅員|えきいん}さん"], ["rain", "{雨|あめ}"]];
export const TALE_ASK = "{駅員|えきいん}さんは、このかさを{初|はじ}めて{見|み}ましたか。";
export const TALE_OPTIONS = ["はい、{初|はじ}めてです。", "いいえ、{三回目|さんかいめ}です。", "いいえ、{二回目|にかいめ}です。", "わかりません。"];

export const STEP_JA = ["読む", "ことば", "指示語", "順番", "要点"];

/** Satu berita di lembar koran, disiapkan server dari rak Artikel & Bacaan (app/practice/reading/page.tsx). */
export type SheetNews = { id: string; date: string; minutes: number; headline: string[]; text: string; title: Record<"id" | "en" | "ja", string>; topic: Record<"id" | "en" | "ja", string> };
