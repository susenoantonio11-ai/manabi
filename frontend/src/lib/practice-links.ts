import { studyRoomHref } from "@/lib/exam-room";
import type { Category } from "@/lib/schemas";

/** Mode latihan cepat. Ujian (simulasi JLPT/JFT, Class Exam, Quiz) ada di Smart Exam Room, /exam. */
export const START_MODES = ["learning", "random", "review", "bookmark"] as const;
export type StartMode = (typeof START_MODES)[number];
export const isStartMode = (m: string): m is StartMode => (START_MODES as readonly string[]).includes(m);
const CATEGORIES: Category[] = ["vocabulary", "kanji", "grammar", "reading", "listening"];
/** Batas jumlah soal per sesi dari API (PracticeCreate.count le=100). */
const MAX_COUNT = 100;
const DEFAULT_COUNT = 20;

/** Tautan yang langsung membuka sesi latihan (Review, Acak, Bookmark, atau belajar per kategori). */
export function practiceStartHref(mode: StartMode, opts: { category?: Category; level?: number | null; count?: number } = {}) {
  const p = new URLSearchParams({ mode });
  if (opts.category) p.set("category", opts.category);
  if (opts.level) p.set("level", String(opts.level));
  if (opts.count) p.set("count", String(opts.count));
  return `/practice/start?${p}`;
}

/**
 * Soal ujian satu level dari semua materi (JLPT dan JFT) ada di Ruang Belajar (docs/127). Tab Latihan di kelas hanya tentang
 * materi yang sedang dibuka (docs/128), jadi tautan selevel tidak lagi ke sana.
 */
const levelExam = (category: Category) => (level: number | "jft") => studyRoomHref(level === "jft" ? { exam: "jft", category } : { exam: "jlpt", level, category });
export const kanjiExamHref = levelExam("kanji");
export const vocabularyExamHref = levelExam("vocabulary");
export const grammarExamHref = levelExam("grammar");
export const readingExamHref = levelExam("reading");
export const choukaiExamHref = levelExam("listening");

/** Soal dari satu bahan Learning Materials. */
export const materialHref = (id: string) => `/practice/materials/${id}`;

/** Kelas Daily Conversation Class dengan ruang Smart Classroom terbuka: papan percakapan (docs/116) atau tab Latihan. */
/** Satu pertemuan buku 会話 di Daily Conversation Class (docs/248), misalnya w5-1. */
export const bookTalkHref = (id: string) => `/practice/choukai/learning/class?${new URLSearchParams({ view: "class", tab: "board", book: id })}`;
export const choukaiRoomHref = (p: { talk?: string; room?: "board" | "practice"; drill?: string }) => `/practice/choukai/learning/class?${new URLSearchParams({ room: "board", ...p })}`;

/** Kelas Introduce to Japanese dengan ruang Smart Classroom terbuka: papan Huruf Interaktif atau tab Latihan (docs/117). */
export const introRoomHref = (p: { lesson?: string; room?: "board" | "practice"; drill?: string; cards?: string } = {}) => `/course/introduce-to-japanese/class?${new URLSearchParams({ room: "board", ...p })}`;

/** Isi alamat /practice/start. `cats` (dipisah koma) dari tautan Learning Center lama tetap dibaca. */
export function parsePracticeStart(sp: URLSearchParams) {
  const raw = [...(sp.get("cats") ?? "").split(","), sp.get("category") ?? ""];
  const level = Number(sp.get("level"));
  return {
    mode: START_MODES.find((m) => m === sp.get("mode")) ?? ("learning" as StartMode),
    categories: CATEGORIES.filter((c) => raw.includes(c)),
    level: level >= 1 && level <= 5 ? level : null,
    count: Math.max(1, Math.min(MAX_COUNT, Math.floor(Number(sp.get("count"))) || DEFAULT_COUNT)),
  };
}

/**
 * Membuka kelas tanpa menunjuk isi tertentu: halaman depannya di JFT (docs/121), langsung ruangnya di kelas pada
 * lib/class-doors.ts (docs/160, docs/163). Tautan ke satu kanji, pola, kata, bacaan, atau latihan tertentu tetap langsung ke isinya.
 */
export const classFrontHref = (path: string, p: Record<string, string | number> = {}) => `${path}?${new URLSearchParams({ view: "dashboard", ...Object.fromEntries(Object.entries(p).map(([a, b]) => [a, String(b)])) })}`;
/** Tujuan menu "Smart Classroom": halaman yang menjelaskan ruangnya, bisa dibuka tamu (docs/154). */
export const SMART_CLASSROOM_HREF = "/smart-classroom";
