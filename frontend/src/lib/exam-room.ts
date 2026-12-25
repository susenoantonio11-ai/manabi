import type { MockAvailability, SessionBrief } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";

/** Nama resmi halaman Exam Simulation (mockup user 2026-12-22), sama di semua bahasa. */
export const SMART_EXAM_ROOM = "Smart Exam Room";
export const SMART_EXAM_ROOM_JA = "スマート試験ルーム";

/** center = halaman utama. Dua tab lainnya halaman kerja sendiri. */
export const EXAM_TABS = ["center", "results", "settings"] as const;
export type ExamTab = (typeof EXAM_TABS)[number];
export const EXAM_TYPES = ["jlpt", "jft", "class", "quiz"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
/** Padanan Jepang jenis ujian. "JLPT"/"JFT" tidak pernah berdiri sendiri (CLAUDE.md aturan 24). */
export const EXAM_TYPE_JA: Record<ExamType, string> = {
  jlpt: "JLPT 模擬試験",
  jft: "JFT 模擬試験",
  class: "クラス試験",
  quiz: "クイズ・理解度テスト",
};

export const CATEGORIES: Category[] = ["vocabulary", "kanji", "grammar", "reading", "listening"];
export const LEVELS = [1, 2, 3, 4, 5] as const;
export const SCALES = { full: 1, half: 0.5, mini: 0.25 } as const;
export type Scale = keyof typeof SCALES;
/** Backend menolak simulasi dengan soal kurang dari ini. */
export const MIN_MOCK_QUESTIONS = 10;

/** Kartu ujian di Smart Exam Room dengan pilihan yang sudah terisi (docs/120). Tanpa level = memakai level di Exam Settings. */
export function examSetupHref(type: ExamType, opts: { level?: number | null; category?: string } = {}) {
  const p = new URLSearchParams({ type });
  if (opts.level) p.set("level", String(opts.level));
  if (opts.category) p.set("category", opts.category);
  return `/exam?${p}#pilih`;
}
/** Ruang Belajar 自習室 (docs/127): soal ujian dengan bantuan. JFT tidak punya kelas kanji sendiri, jadi dibuka di bagian 文字と語彙. */
export function studyRoomHref(p: { exam: "jlpt" | "jft"; level?: number | null; category?: Category | null }) {
  const q = new URLSearchParams({ exam: p.exam });
  if (p.exam === "jlpt" && p.level) q.set("level", String(p.level));
  if (p.category) q.set("class", p.exam === "jft" && p.category === "kanji" ? "vocabulary" : p.category);
  return `/exam/study?${q}`;
}
/** Kartu Persiapan di Smart Exam Room (docs/126), pengganti halaman /course/jlpt/n5 sampai n1. */
export function prepHref(level: number, category?: string) {
  const p = new URLSearchParams({ type: "prep", level: String(level) });
  if (category) p.set("category", category);
  return `/exam?${p}#pilih`;
}
/** Pilihan simulasi JLPT yang lengkap: sumber soal, folder audio, waktu sendiri (docs/76). */
export const jlptOptionsHref = (level: number | null) => (level ? `/exam/jlpt?level=${level}` : "/exam/jlpt");

/** Isi alamat /exam. Tautan lama (?tab=mock, ?category=…, ?mode=exam) membuka kartu ujian dengan pilihan yang sama. */
export function parseExamRoom(sp: URLSearchParams) {
  const cat = sp.get("category");
  const category = CATEGORIES.find((c) => c === cat) ?? null;
  const type = ([...EXAM_TYPES, "prep"] as const).find((x) => x === sp.get("type"));
  const level = Number(sp.get("level"));
  return {
    tab: EXAM_TABS.find((x) => x === sp.get("tab")) ?? ("center" as ExamTab),
    type: type ?? (category || sp.get("mode") === "exam" ? ("class" as ExamType) : null),
    level: level >= 1 && level <= 5 ? level : null,
    category,
  };
}

// ------------------------------------------------------------------ pengaturan ujian (perangkat ini)

export type ExamSettings = {
  type: ExamType;
  level: number;
  scale: Scale;
  aiAnalysis: boolean;
  unverified: boolean;
};
export const DEFAULT_SETTINGS: ExamSettings = { type: "jlpt", level: 1, scale: "full", aiAnalysis: true, unverified: false };
const SETTINGS_KEY = "manabi.exam.settings";
const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function readExamSettings(): ExamSettings {
  try {
    const s = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") as Partial<ExamSettings>;
    const d = DEFAULT_SETTINGS;
    return {
      type: EXAM_TYPES.find((x) => x === s.type) ?? d.type,
      level: clamp(s.level, 1, 5, d.level),
      scale: s.scale && s.scale in SCALES ? s.scale : d.scale,
      aiAnalysis: s.aiAnalysis ?? d.aiAnalysis,
      unverified: s.unverified ?? d.unverified,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function saveExamSettings(s: ExamSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // penyimpanan diblokir: pengaturan berlaku sampai halaman ditutup
  }
}

// ------------------------------------------------------------------ format simulasi JLPT

/** Bagian ujian. 文字・語彙 mencakup kategori kanji dan kosakata. */
export const MOCK_GROUPS = [
  { key: "moji", ja: "文字・語彙", cats: ["kanji", "vocabulary"] },
  { key: "bunpou", ja: "文法", cats: ["grammar"] },
  { key: "dokkai", ja: "読解", cats: ["reading"] },
  { key: "choukai", ja: "聴解", cats: ["listening"] },
] as const;
export type MockGroup = (typeof MOCK_GROUPS)[number]["key"];
export const ALL_GROUPS: MockGroup[] = MOCK_GROUPS.map((g) => g.key);
export const groupCategories = (groups: MockGroup[]): Category[] => MOCK_GROUPS.filter((g) => groups.includes(g.key)).flatMap((g) => [...g.cats]);

/** Pratinjau simulasi: soal yang akan terambil dan waktu per bagian (rumus sama dengan mock_blueprint.py di backend). */
export function mockPlan(avail: MockAvailability, cats: string[], scale: Scale, customMinutes: number | null) {
  const bp = avail.blueprint;
  const want = (c: string) => Math.max(1, Math.round((bp.target[c] ?? 0) * SCALES[scale]));
  const rows = bp.timed_sections.map((s) => {
    const chosen = s.categories.filter((c) => cats.includes(c));
    const target = chosen.reduce((a, c) => a + want(c), 0);
    const got = chosen.reduce((a, c) => a + Math.min(want(c), avail.by_category[c] ?? 0), 0);
    const full = s.categories.reduce((a, c) => a + (bp.target[c] ?? 0), 0);
    const minutes = !got ? 0 : got >= full ? s.official_minutes : Math.max(3, Math.round((s.official_minutes * got) / full));
    return { key: s.key, title: s.title, official: s.official_minutes, on: chosen.length > 0, target, got, minutes };
  });
  const active = rows.filter((r) => r.got > 0);
  if (customMinutes) {
    const weight = active.reduce((a, r) => a + r.official, 0) || 1;
    for (const r of active) r.minutes = Math.max(1, Math.round((customMinutes * r.official) / weight));
  }
  return { rows, total: active.reduce((a, r) => a + r.got, 0), minutes: active.reduce((a, r) => a + r.minutes, 0) };
}

// ------------------------------------------------------------------ riwayat

const MODE_TYPE: Record<string, ExamType> = { mock: "jlpt", exam: "class", random: "quiz" };
/** Jenis ujian satu sesi, null = bukan ujian (sesi belajar, review, bookmark). */
export const sessionType = (s: SessionBrief): ExamType | null => (s.source === "jft" ? "jft" : (MODE_TYPE[s.mode] ?? null));
export const sessionHref = (s: SessionBrief) => (s.mode === "mock" ? `/mock-exam/session/${s.id}` : `/practice/session/${s.id}`);
export const isFinished = (s: SessionBrief) => s.status === "submitted" || s.status === "expired";
export const accuracyPct = (s: SessionBrief) =>
  isFinished(s) && s.correct_count !== null && s.total_questions ? Math.round((s.correct_count / s.total_questions) * 1000) / 10 : null;

/** Nilai sesi selesai: estimasi skor untuk simulasi JLPT, jumlah benar untuk yang lain. */
export function sessionScore(s: SessionBrief): { value: number; max: number; estimate: boolean } | null {
  if (!isFinished(s)) return null;
  const e = s.estimated_result;
  if (e?.total_estimate !== undefined && e.total_max) return { value: Math.round(e.total_estimate), max: e.total_max, estimate: true };
  return s.correct_count !== null && s.total_questions ? { value: s.correct_count, max: s.total_questions, estimate: false } : null;
}
export const scorePct = (s: SessionBrief) => {
  const x = sessionScore(s);
  return x ? Math.round((x.value / x.max) * 100) : null;
};
