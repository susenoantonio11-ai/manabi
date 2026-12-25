import { studyRoomHref } from "@/lib/exam-room";
import { classFrontHref, practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";

/**
 * Tujuan setiap pilihan di kartu Persiapan (docs/126). Semua alamatnya hanya di sini, jadi bila tujuannya berganti, cukup
 * berkas ini yang diubah.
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

/** Soal ujian dibuka di Ruang Belajar 自習室 (docs/127), bukan lagi di tab Latihan kelas. */
export const prepExamHref = ({ exam, cat, level }: At) => studyRoomHref({ exam, level, category: cat });
