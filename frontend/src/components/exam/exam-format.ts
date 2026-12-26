/**
 * Susunan ujian Smart Exam Room (docs/120). Nama 問題 selalu bahasa Jepang (user 2026-12-25). Jumlah soal per 問題 mengikuti format
 * JLPT dan jumlah per kategori harus sama dengan TARGET di backend/app/services/mock_blueprint.py. Teks tiga bahasa di exam-center-text.ts.
 */
import type { ClipName } from "@/components/choukai/choukai-master-data";
import { DAILY_CONVERSATION_CLASS, GRAMMAR_MASTER_CLASS, KANJI_MASTER_CLASS, READING_MASTER_CLASS, VOCABULARY_MASTER_CLASS } from "@/lib/brand-assets";
import type { Category } from "@/lib/schemas";

export const LEVELS_ASC = [5, 4, 3, 2, 1] as const;
export const EXAM_CLASSES = ["kanji", "vocabulary", "grammar", "reading", "listening"] as const satisfies Category[];
export const CLASS_JA: Record<Category, string> = { kanji: "漢字", vocabulary: "語彙", grammar: "文法", reading: "読解", listening: "聴解" };
export const CLASS_MASTER: Record<Category, string> = { kanji: KANJI_MASTER_CLASS, vocabulary: VOCABULARY_MASTER_CLASS, grammar: GRAMMAR_MASTER_CLASS, reading: READING_MASTER_CLASS, listening: DAILY_CONVERSATION_CLASS };
export const CLASS_HREF: Record<Category, string> = { kanji: "/kanji", vocabulary: "/vocabulary", grammar: "/grammar", reading: "/practice/reading", listening: "/practice/choukai" };

export type PartKey = "words" | "grammar_reading" | "language" | "listening";
type Mondai = [name: string, count: number, category: Category, options?: 3];
/** key = nama bagian di teks, section = key bagian di server. Nomor 聴解 mulai lagi di setiap 問題 dan diawali baris 例. */
export type Paper = { key: PartKey; section: string; ja: string; short: string; minutes: number; cats: Category[]; mondai: Mondai[] };

const words = (minutes: number, counts: number[]): Paper => ({
  key: "words", section: "vocab", ja: "言語知識（文字・語彙）", short: "文字・語彙", minutes, cats: ["kanji", "vocabulary"],
  mondai: (["漢字読み", "表記", "文脈規定", "言い換え類義", "用法"] as const).slice(0, counts.length).map((name, i) => [name, counts[i], i < 2 ? "kanji" : "vocabulary"]),
});
const reading = (minutes: number, mondai: Mondai[]): Paper => ({ key: "grammar_reading", section: "grammar_reading", ja: "言語知識（文法）・読解", short: "文法・読解", minutes, cats: ["grammar", "reading"], mondai });
const language = (minutes: number, mondai: Mondai[]): Paper => ({ key: "language", section: "lk_reading", ja: "言語知識（文字・語彙・文法）・読解", short: "言語知識・読解", minutes, cats: ["kanji", "vocabulary", "grammar", "reading"], mondai });
const listening = (minutes: number, mondai: [string, number, 3?][]): Paper => ({ key: "listening", section: "listening", ja: "聴解", short: "聴解", minutes, cats: ["listening"], mondai: mondai.map(([name, n, options]) => [name, n, "listening", options]) });
const grammar = (a: number, b: number, c: number): Mondai[] => [["文の文法１", a, "grammar"], ["文の文法２", b, "grammar"], ["文章の文法", c, "grammar"]];
const read = (rows: [string, number][]): Mondai[] => rows.map(([name, n]) => [name, n, "reading"]);

export const PAPERS: Record<number, Paper[]> = {
  5: [
    words(20, [7, 5, 6, 3]),
    reading(40, [...grammar(9, 4, 4), ...read([["内容理解・短文", 2], ["内容理解・中文", 2], ["情報検索", 1]])]),
    listening(30, [["課題理解", 7], ["ポイント理解", 6], ["発話表現", 5, 3], ["即時応答", 6, 3]]),
  ],
  4: [
    words(25, [7, 5, 8, 4, 4]),
    reading(55, [...grammar(13, 4, 4), ...read([["内容理解・短文", 3], ["内容理解・中文", 3], ["情報検索", 2]])]),
    listening(35, [["課題理解", 8], ["ポイント理解", 7], ["発話表現", 5, 3], ["即時応答", 8, 3]]),
  ],
  3: [
    words(30, [8, 6, 11, 5, 5]),
    reading(70, [...grammar(13, 5, 4), ...read([["内容理解・短文", 4], ["内容理解・中文", 6], ["内容理解・長文", 4], ["情報検索", 2]])]),
    listening(40, [["課題理解", 6], ["ポイント理解", 6], ["概要理解", 3], ["発話表現", 4, 3], ["即時応答", 9, 3]]),
  ],
  2: [
    language(105, [
      ["漢字読み", 5, "kanji"], ["表記", 5, "kanji"], ["語形成", 3, "vocabulary"], ["文脈規定", 7, "vocabulary"], ["言い換え類義", 5, "vocabulary"], ["用法", 5, "vocabulary"],
      ...grammar(12, 5, 4), ...read([["内容理解・短文", 5], ["内容理解・中文", 8], ["統合理解", 2], ["主張理解", 3], ["情報検索", 2]]),
    ]),
    listening(50, [["課題理解", 5], ["ポイント理解", 6], ["概要理解", 5], ["即時応答", 11, 3], ["統合理解", 3]]),
  ],
  1: [
    language(110, [
      ["漢字読み", 6, "kanji"], ["文脈規定", 7, "vocabulary"], ["言い換え類義", 6, "vocabulary"], ["用法", 6, "vocabulary"],
      ...grammar(10, 5, 4), ...read([["内容理解・短文", 4], ["内容理解・中文", 8], ["内容理解・長文", 3], ["統合理解", 2], ["主張理解", 3], ["情報検索", 2]]),
    ]),
    listening(55, [["課題理解", 5], ["ポイント理解", 6], ["概要理解", 5], ["即時応答", 11, 3], ["統合理解", 3]]),
  ],
};
export const countOf = (p: Paper) => p.mondai.reduce((a, m) => a + m[1], 0);

/** Empat bagian JFT-Basic. Jumlah soal per bagian simulasi MANABI hanya perkiraan. */
export const JFT_PARTS: { ja: string; cats: Category[] }[] = [
  { ja: "文字と語彙", cats: ["kanji", "vocabulary"] },
  { ja: "会話と表現", cats: ["grammar"] },
  { ja: "聴解", cats: ["listening"] },
  { ja: "読解", cats: ["reading"] },
];
export const JFT_TARGETS = ["A1", "A2.1", "A2.2"] as const;
export const JFT_FULL = { questions: 50, minutes: 60 };
/** Jumlah soal di empat bagian JFT, sama dengan JFT_FORMAT di mock_blueprint.py. */
export const JFT_COUNTS: Record<Category, number> = { kanji: 13, vocabulary: 13, grammar: 13, listening: 12, reading: 12 };

/** Contoh soal per kelas, dibuat MANABI. Urutannya sama dengan EXAM_CLASSES, pertanyaan dan penjelasannya di teks. */
export const CLASS_SAMPLES: { before: string; mark: string; after: string; options: string[]; answer: number; clip?: ClipName }[] = [
  { before: "牛乳を", mark: "冷やす", after: "。", options: ["さます", "ひやす", "こおす", "いやす"], answer: 1 },
  { before: "毎朝、犬を散歩に", mark: "　　", after: "。", options: ["持っていく", "送っていく", "連れていく", "届けていく"], answer: 2 },
  { before: "ドアの前に車が", mark: "　　", after: "ので、出られません。", options: ["止めてある", "止めておく", "止めてみる", "止めてしまう"], answer: 0 },
  { before: "「本日は定休日です。明日は午前十時に開店します。」", mark: "", after: "", options: ["十時に開きます", "十時に閉まります", "一日中開いています", "休みです"], answer: 3 },
  { before: "", mark: "", after: "", options: ["はい、手伝いました。", "ええ、いいですよ。", "いいえ、どういたしまして。"], answer: 1, clip: "q0" },
];

/** Contoh lembar jawaban N3: kertas, 問題, nomor, pilihan siswa, kunci. Alasan dan pelajarannya di teks dengan urutan yang sama. */
export type SampleMiss = { cat: Category; paper: number; mondai: number; no: number; picked: number; key: number; stem: string; pickedText: string; keyText: string; back?: boolean };
export const SAMPLE_LEVEL = 3;
export const SAMPLE_MISSES: SampleMiss[] = [
  { cat: "kanji", paper: 0, mondai: 0, no: 5, picked: 1, key: 2, stem: "約束の時間に遅れてすみません。", pickedText: "たおれて", keyText: "おくれて", back: true },
  { cat: "vocabulary", paper: 0, mondai: 2, no: 17, picked: 2, key: 1, stem: "電車の中に傘を（　　）しまった。", pickedText: "なくなって", keyText: "忘れて" },
  { cat: "vocabulary", paper: 0, mondai: 2, no: 21, picked: 4, key: 2, stem: "このシャツは少し（　　）ので、大きいサイズに換えてください。", pickedText: "ゆるい", keyText: "きつい" },
  { cat: "grammar", paper: 1, mondai: 0, no: 6, picked: 1, key: 2, stem: "毎日練習した（　　）、漢字が読めるようになった。", pickedText: "せいで", keyText: "おかげで" },
  { cat: "grammar", paper: 1, mondai: 0, no: 9, picked: 3, key: 1, stem: "忘れない（　　）、メモしておきます。", pickedText: "までに", keyText: "うちに", back: true },
  { cat: "reading", paper: 1, mondai: 3, no: 24, picked: 4, key: 2, stem: "「会議は三時からの予定でしたが、一時間早くなりました。」\n会議は何時からですか。", pickedText: "四時", keyText: "二時" },
  { cat: "listening", paper: 2, mondai: 1, no: 3, picked: 2, key: 3, stem: "「会議室、二階でしたよね。」\n「あ、それが、三階に変わったんです。」\n会議室は何階ですか。", pickedText: "二階", keyText: "三階" },
  { cat: "listening", paper: 2, mondai: 1, no: 6, picked: 1, key: 3, stem: "「コーヒー、もう一杯いかがですか。」\n「いえ、もう結構です。」\n女の人はどうしますか。", pickedText: "もう一杯飲む", keyText: "もう飲まない" },
];
