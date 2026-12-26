import { examSetupHref } from "@/lib/exam-room";

/** Level JLPT dari yang termudah. */
export const JLPT_LEVELS = [5, 4, 3, 2, 1];

/** Enam pintu ke modul MANABI di satu level, dipakai /course/jlpt. key sama dengan GET /jlpt/overview. */
export const JLPT_MODULES = [
  { key: "vocabulary", ja: "語彙", short: "語彙", href: (lv: number) => `/vocabulary/learn?level=${lv}` },
  { key: "kanji", ja: "漢字", short: "漢字", href: (lv: number) => `/kanji/learn?level=${lv}` },
  { key: "grammar", ja: "文法", short: "文法", href: (lv: number) => `/grammar?level=${lv}` },
  { key: "reading", ja: "読解", short: "読解", href: (lv: number) => `/practice/reading/class?level=${lv}` },
  { key: "choukai", ja: "聴解", short: "聴解", href: (lv: number) => `/practice/choukai/learning/class?level=${lv}` },
  { key: "mock", ja: "模擬試験", short: "模試", href: (lv: number) => examSetupHref("jlpt", { level: lv }) },
] as const;
