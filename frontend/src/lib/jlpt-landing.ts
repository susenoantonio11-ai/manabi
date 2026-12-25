import { examSetupHref } from "@/lib/exam-room";

/** Level JLPT dari yang termudah. */
export const JLPT_LEVELS = [5, 4, 3, 2, 1];

/** Enam pintu ke modul MANABI di satu level, dipakai /course/jlpt dan halaman levelnya. key sama dengan GET /jlpt/overview. */
export const JLPT_MODULES = [
  { key: "vocabulary", ja: "語彙", short: "語彙", href: (lv: number) => `/library/vocabulary?tab=jlpt&level=${lv}` },
  { key: "kanji", ja: "漢字", short: "漢字", href: (lv: number) => `/kanji/learn?level=${lv}` },
  { key: "grammar", ja: "文法", short: "文法", href: (lv: number) => `/grammar?level=${lv}` },
  { key: "reading", ja: "読解", short: "読解", href: (lv: number) => `/practice/reading?level=${lv}` },
  { key: "choukai", ja: "聴解", short: "聴解", href: (lv: number) => `/course/jlpt/choukai?level=${lv}` },
  { key: "mock", ja: "模擬試験", short: "模試", href: (lv: number) => examSetupHref("jlpt", { level: lv }) },
] as const;

export const jlptLevelHref = (level: number) => `/course/jlpt/n${level}`;
/** "n5" -> 5, selain n1 sampai n5 -> null. */
export const parseJlptLevel = (slug: string) => (/^n[1-5]$/.test(slug) ? Number(slug[1]) : null);
