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

/** Soal kanji JLPT dan JFT di tab Latihan Kanji Master Class (docs/112), pengganti /kanji/practice. */
export const kanjiExamHref = (level: number | "jft") => `/kanji/learn?tab=practice&drill=exam&level=${level}`;

/** Soal grammar JLPT dan JFT di tab Latihan Grammar Master Class (docs/113), pengganti /grammar/practice. */
export const grammarExamHref = (level: number | "jft") => `/grammar/learn?tab=practice&drill=exam&level=${level}`;

/** Soal kosakata JLPT dan JFT di tab Latihan Vocabulary Master Class (docs/114). */
export const vocabularyExamHref = (level: number | "jft") => `/vocabulary/learn?tab=practice&drill=exam&level=${level}`;

/** Soal membaca JLPT dan JFT di tab Latihan Reading Master Class (docs/115), pengganti Dokkai Practice. */
export const readingExamHref = (level: number | "jft") => `/practice/reading/class?tab=practice&drill=exam&${level === "jft" ? "exam" : "level"}=${level}`;

/** Kelas Choukai Master Class dengan ruang Smart Classroom terbuka: papan percakapan (docs/116) atau tab Latihan. */
export const choukaiRoomHref = (p: { talk?: string; room?: "board" | "practice"; drill?: string }) => `/practice/choukai/learning/class?${new URLSearchParams({ room: "board", ...p })}`;

/** Soal listening JLPT dan JFT di tab Latihan Choukai Master Class (docs/116), pengganti /practice/choukai/practice. */
export const choukaiExamHref = (level: number | "jft") => `/practice/choukai/learning/class?tab=practice&drill=exam&exam=${level}`;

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
 * Tombol "Masuk Smart Classroom" di semua halaman program (docs/121): selalu ke halaman depan kelasnya dulu, dengan pelajaran
 * yang disarankan di papan pembuka. Tautan ke satu kanji, pola, kata, bacaan, atau latihan tertentu tetap langsung ke isinya.
 */
export const classFrontHref = (path: string, p: Record<string, string | number> = {}) => `${path}?${new URLSearchParams({ view: "dashboard", ...Object.fromEntries(Object.entries(p).map(([a, b]) => [a, String(b)])) })}`;
