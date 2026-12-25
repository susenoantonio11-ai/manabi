import { choukaiExamHref, classFrontHref, grammarExamHref, kanjiExamHref, practiceStartHref, readingExamHref, vocabularyExamHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";

/**
 * Tujuan setiap pilihan di kartu Persiapan (docs/126). Semua alamatnya hanya di sini, jadi bila tujuannya berganti, misalnya ke
 * ruang belajar persiapan, cukup berkas ini yang diubah.
 */
export type PrepExam = "jlpt" | "jft";
/** next = parameter pelajaran berikutnya di kelas itu, mis. { module: "20" }. */
type At = { exam: PrepExam; cat: Category; level: number; next?: Record<string, string> };

const CLASS_PATH: Record<Category, string> = { kanji: "/kanji/learn", vocabulary: "/vocabulary/learn", grammar: "/grammar/learn", reading: "/practice/reading/class", listening: "/practice/choukai/learning/class" };
const jftPath = (cat: Category) => `/course/jft/${cat === "listening" ? "choukai" : cat}`;

/** Jenis latihan tiap kelas, sama dengan ?drill= di tab Latihan kelasnya. */
export const PREP_DRILLS: Record<Category, readonly [string, string, string]> = {
  kanji: ["quiz", "flashcard", "writing"],
  vocabulary: ["reading", "meaning", "flashcard"],
  grammar: ["form", "pattern", "flashcard"],
  reading: ["speed", "quiz", "flashcard"],
  listening: ["quick", "numbers", "flashcard"],
};
/** Latihan untuk pilihan Semua. */
export const PREP_MIXED = ["review", "random", "bookmark"] as const;

/** Halaman depan Smart Classroom dengan level, pelajaran berikutnya, dan waktu yang sudah terpilih. */
export const prepLessonHref = ({ exam, cat, level, next }: At, minutes: number) =>
  exam === "jft" ? classFrontHref(jftPath(cat), { ...next, minutes }) : classFrontHref(CLASS_PATH[cat], { level, ...next, minutes });

export const prepDrillHref = ({ exam, cat, level, next }: At, drill: number) =>
  exam === "jft"
    ? `${jftPath(cat)}?${new URLSearchParams({ ...next, view: "class", tab: "practice" })}`
    : `${CLASS_PATH[cat]}?${new URLSearchParams({ level: String(level), ...next, tab: "practice", drill: PREP_DRILLS[cat][drill] })}`;
export const prepMixedHref = (drill: number, level: number) => practiceStartHref(PREP_MIXED[drill], { level });

const EXAM_HREF: Record<Category, (level: number | "jft") => string> = { kanji: kanjiExamHref, vocabulary: vocabularyExamHref, grammar: grammarExamHref, reading: readingExamHref, listening: choukaiExamHref };
export const prepExamHref = ({ exam, cat, level }: At) => EXAM_HREF[cat](exam === "jft" ? "jft" : level);
