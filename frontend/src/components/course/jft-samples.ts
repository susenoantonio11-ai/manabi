import type { JftCategory } from "@/lib/jft-curriculum";
import { choukaiExamHref, grammarExamHref, readingExamHref } from "@/lib/practice-links";
import { prepStartHref } from "@/lib/prep-links";
import type { JftPart } from "./jft-text";

/** Soal buatan MANABI. say = kalimat yang dibacakan server, sign = pengumuman, line = ucapan lawan bicara. */
export type Sample = { say?: string; sign?: string; line?: string; ask: string; options: string[]; right: number };
/** Empat bagian ujian menurut urutannya. stage = bagian di buku, cats = kategori di hasil simulasi. */
export const PARTS: { key: JftPart; ja: string; stage: number; cats: string[]; mods: JftCategory[]; drill: string; sample: Sample }[] = [
  {
    key: "words", ja: "文字と語彙", stage: 1, cats: ["vocabulary", "kanji"], mods: ["vocabulary", "kanji"], drill: prepStartHref({ exam: "jft", level: 4, cat: "vocabulary" }),
    sample: { ask: "部屋が暗いので、電気を（　　）ください。", options: ["あけて", "つけて", "とって", "のって"], right: 1 },
  },
  {
    key: "talk", ja: "会話と表現", stage: 2, cats: ["grammar"], mods: ["grammar"], drill: grammarExamHref("jft"),
    sample: { line: "「この資料、コピーしましょうか。」", ask: "「（　　）。3枚お願いします。」", options: ["いただきます", "おだいじに", "ありがとうございます", "ごめんください"], right: 2 },
  },
  {
    key: "listening", ja: "聴解", stage: 3, cats: ["listening"], mods: ["choukai"], drill: choukaiExamHref("jft"),
    sample: { say: "まもなく、2番線に電車がまいります。", ask: "電車は何番線に来ますか。", options: ["1番線", "2番線", "3番線", "4番線"], right: 1 },
  },
  {
    key: "reading", ja: "読解", stage: 4, cats: ["reading"], mods: ["reading"], drill: readingExamHref("jft"),
    sample: { sign: "営業時間　10:00～20:00\n本日は17時に閉店します。", ask: "今日は何時まで開いていますか。", options: ["10時", "12時", "17時", "20時"], right: 2 },
  },
];
