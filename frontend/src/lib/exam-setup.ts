/**
 * Pengaturan ujian (docs/130, docs/132): satu bentuk pilihan untuk Persiapan, simulasi JLPT, simulasi JFT, ujian kelas, dan kuis. Susunan soal, jumlah
 * per jenis, dan waktunya selalu dihitung server. Di sini hanya bentuk pilihan dan jawabannya.
 */
import { z } from "zod";
import { EXAM_TYPES, type ExamSettings, type ExamType, type Scale } from "@/lib/exam-room";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";

export const SETUP_KINDS = ["prep", ...EXAM_TYPES] as const;
export type SetupKind = "prep" | ExamType;
export const FOCUSES = ["weak", "wrong", "new", "marked"] as const;
export const AIDS = ["furigana", "translation", "dictionary", "reader"] as const;
export const REVEALS = ["each", "part", "end"] as const;
export const SOURCES = ["auto", "next", "pick"] as const;
export type Aid = (typeof AIDS)[number];
/** Penjaga ujian (docs/226). limit = peringatan yang diizinkan, 0 = tanpa batas. */
export type Guard = { on: boolean; full: boolean; leave: boolean; copy: boolean; limit: 0 | 1 | 3 | 5; after: "record" | "submit" };
/** Ujian kelas dan simulasi: hanya akun official yang boleh mematikannya. Server menjaganya juga (exam_guard.py). */
export const isStrict = (kind: SetupKind) => kind === "class" || isSim(kind);

/** Panel "Atur lebih rinci" di kartu Smart Exam Room, terbuka dengan pilihan yang sudah terisi. mine = langsung ke riwayat soal otomatis. */
export function examOptionsHref(type: SetupKind, opts: { exam?: "jlpt" | "jft"; level?: number | null; category?: Category | null; mine?: boolean } = {}) {
  const p = new URLSearchParams({ type });
  if (type === "prep" && opts.exam === "jft") p.set("exam", "jft");
  if (opts.level) p.set("level", String(opts.level));
  if (opts.category !== undefined && !isSim(type)) p.set("category", opts.category ?? "all");
  p.set("open", opts.mine ? "saved" : "rules");
  return `/exam?${p}#pilih`;
}

// ------------------------------------------------------------------ pilihan

/** Pilihan cepat di kartu. Langsung berlaku, tidak perlu disimpan. */
export type Quick = { exam: "jlpt" | "jft"; level: number; cat: Category | null; scale: Scale; count: number };
/** Isi panel "Atur lebih rinci". Baru berlaku setelah siswa menekan Simpan. time: usual = seperti ujian, own = minutes, free = tanpa batas. */
export type Rules = {
  /** Kertas, bagian, kelas, atau bentuk soal yang tidak ikut. */
  off: string[];
  focus: (typeof FOCUSES)[number][];
  time: "usual" | "own" | "free";
  minutes: number;
  audio: "once" | "free";
  aids: Aid[];
  reveal: (typeof REVEALS)[number];
  source: (typeof SOURCES)[number];
  packages: string[];
  /** Susunan otomatis yang dilanjutkan. null = buat soal baru, "" = riwayat dibuka tetapi belum ada yang dipilih. */
  resume: string | null;
  unverified: boolean;
  ai: boolean;
  guard: Guard;
};

export const isSim = (kind: SetupKind) => kind === "jlpt" || kind === "jft";
/** Paket bernomor dengan kunci berurutan (docs/250). Ujian kelas dan kuis tetap memakai daftar paket sumbernya. */
export const usesPacks = (kind: SetupKind) => kind === "prep" || isSim(kind);
export const isRelaxed = (kind: SetupKind) => kind === "prep" || kind === "quiz";
export const COUNTS: Record<"class" | "quiz", number[]> = { class: [20, 40, 60], quiz: [10, 20, 30] };

/** Aturan sebelum siswa mengubah apa pun. */
export const rulesOf = (kind: SetupKind, s: ExamSettings): Rules => ({
  off: [], focus: [], time: isRelaxed(kind) ? "free" : "usual", minutes: 0, audio: isRelaxed(kind) ? "free" : "once", aids: kind === "prep" ? [...AIDS] : [],
  reveal: isRelaxed(kind) ? "each" : "end", source: usesPacks(kind) ? "next" : "auto", packages: [], resume: null, unverified: s.unverified, ai: s.aiAnalysis,
  guard: { on: kind !== "prep", full: true, leave: true, copy: true, limit: 3, after: "record" },
});

/** Tempat berlakunya bagian, paket, dan riwayat yang dipilih. Level atau kelas lain punya susunan lain. */
export const placeOf = (kind: SetupKind, q: Pick<Quick, "exam" | "level" | "cat">) =>
  kind === "jft" ? "jft" : kind === "jlpt" ? `N${q.level}` : `${q.exam === "jft" && kind === "prep" ? "jft" : `N${q.level}`}:${q.cat ?? "all"}`;
/** Persiapan semua kelas tidak punya urutan paket sendiri, jadi selalu campuran acak. */
const isMixed = (kind: SetupKind, at: string) => kind === "prep" && at.endsWith(":all");
export const baseRules = (kind: SetupKind, at: string, s: ExamSettings): Rules => ({ ...rulesOf(kind, s), ...(isMixed(kind, at) && { source: "auto" as const }) });
/** v 2 = disimpan sejak ada paket bernomor (docs/250). */
export type Stored = { at: string; rules: Partial<Rules>; v?: number };
export function fitRules(kind: SetupKind, stored: Stored | undefined, at: string, base: Rules): Rules {
  if (!stored) return base;
  const r = { ...base, ...stored.rules, source: stored.rules.source ?? base.source };
  if (stored.at === at) return r;
  return { ...r, off: [], packages: [], resume: null, source: r.source === "pick" || isMixed(kind, at) || isMixed(kind, stored.at) ? base.source : r.source };
}

/** Banyaknya hal yang berbeda, satu untuk setiap pilihan yang terlihat di panel. */
export function rulesDiff(a: Rules, b: Rules) {
  const same = (...keys: (keyof Rules)[]) => keys.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
  const list = (x: Rules) => JSON.stringify([...x.off].sort());
  // Melanjutkan soal lama memakai aturannya sendiri, jadi pilihan lain tidak dihitung
  if (a.resume !== null || b.resume !== null) return a.resume === b.resume ? 0 : 1;
  const guards = (Object.keys(b.guard) as (keyof Guard)[]).map((k) => a.guard[k] === b.guard[k]);
  const packs = a.source === "pick" ? same("packages") : true;
  return [list(a) === list(b), same("source") && packs, same("focus"), same("time") && (a.time !== "own" || same("minutes")), same("audio"), same("aids"), same("reveal"), same("unverified"), same("ai"), ...guards].filter((x) => !x).length;
}

const KEY = "manabi.exam.rules";
export type SavedRules = Partial<Record<SetupKind, Stored>>;
export function readSavedRules(): SavedRules {
  try {
    const all = (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as SavedRules) ?? {};
    const list = (x: unknown) => x === undefined || Array.isArray(x);
    const kept = Object.entries(all).filter(([, v]) => v?.rules && list(v.rules.off) && list(v.rules.packages) && list(v.rules.aids) && list(v.rules.focus));
    // Sebelum ada paket bernomor, asal soalnya selalu undian. Pilihan lama itu tidak dibawa
    return Object.fromEntries(kept.map(([kind, v]) => [kind, usesPacks(kind as SetupKind) && v.v !== 2 && v.rules.resume == null ? { ...v, rules: { ...v.rules, source: undefined, packages: [] } } : v]));
  } catch {
    return {};
  }
}
export function writeSavedRules(all: SavedRules) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // penyimpanan diblokir: pengaturannya berlaku sampai halaman ditutup
  }
}

export function setupBody(kind: SetupKind, c: Quick & Rules, seed: number) {
  return {
    kind, exam: c.exam, level: c.level, category: isSim(kind) ? null : c.cat, scale: c.scale, count: c.count, off: c.off, focus: c.focus,
    minutes: c.time === "own" && c.minutes ? c.minutes : null, no_limit: c.time === "free", audio: c.audio, aids: c.aids, reveal: c.reveal,
    source: c.source, package_ids: c.source === "pick" ? c.packages : [], unverified: c.unverified, ai_analysis: c.ai, guard: c.guard, seed,
  };
}
export type SetupBody = ReturnType<typeof setupBody>;
export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

// ------------------------------------------------------------------ jawaban server

const roomSchema = z.enum(["exam", "mock", "study"]);
export const setupPlanSchema = z.object({
  rows: z.array(
    z.object({
      key: z.string(), ja: z.string(), on: z.boolean(), listening: z.boolean(), want: z.number(), got: z.number(), minutes: z.number(),
      kinds: z.array(z.object({ key: z.string(), ja: z.string(), want: z.number(), got: z.number() })),
    }),
  ),
  want: z.number(),
  total: z.number(),
  minutes: z.number().nullable(),
  pace_minutes: z.number(),
  pool: z.number(),
  packages_total: z.number(),
  packages: z.array(z.object({ id: z.string(), title: z.string(), count: z.number() })),
  matched: z.number().nullable(),
  /** Satu paket yang dikerjakan utuh. running = jawaban yang sudah masuk, null = belum dimulai. */
  pack: z.object({ id: z.string(), title: z.string(), count: z.number() }).nullable(),
  running: z.number().nullable(),
});
export type SetupPlan = z.infer<typeof setupPlanSchema>;
export type SetupRow = SetupPlan["rows"][number];
const packageSchema = z.object({
  id: z.string(), title: z.string(), folder: z.string().nullable(), questions: z.number(), answered: z.number(), done: z.boolean(), score: z.number().nullable(),
  locked: z.boolean(), running: z.boolean(), after: z.string().nullable(), parts: z.array(z.object({ ja: z.string(), n: z.number() })),
});
export type Package = z.infer<typeof packageSchema>;
export const packagesSchema = z.object({ packages: z.array(packageSchema), next_id: z.string().nullable() });
export const setupStartedSchema = z.object({ id: z.string(), room: roomSchema });
export const savedSetSchema = z.object({
  id: z.string(),
  setup: z.object({ kind: z.enum(["prep", "jlpt", "jft", "class", "quiz"]), exam: z.enum(["jlpt", "jft"]), level: z.number(), category: z.string().nullable() }),
  created_at: z.string(),
  total: z.number(),
  packages: z.number(),
  parts: z.array(z.object({ ja: z.string(), n: z.number() })),
  session_id: z.string(),
  room: roomSchema,
  in_progress: z.boolean(),
  answered: z.number(),
  attempts: z.number(),
  score: z.number().nullable(),
});
export type SavedSet = z.infer<typeof savedSetSchema>;

/** Alamat ruang tempat soalnya dikerjakan. */
export function roomHref(started: z.infer<typeof setupStartedSchema>, setup: { exam: "jlpt" | "jft"; level: number; category: string | null }) {
  if (started.room === "mock") return `/mock-exam/session/${started.id}`;
  if (started.room === "exam") return `/practice/session/${started.id}`;
  const q = new URLSearchParams({ exam: setup.exam });
  if (setup.exam === "jlpt") q.set("level", String(setup.level));
  q.set("class", setup.exam === "jft" && setup.category === "kanji" ? "vocabulary" : (setup.category ?? "all"));
  q.set("s", started.id);
  return `/exam/study?${q}`;
}

// ------------------------------------------------------------------ aturan main di dalam ruang

const sessionRulesSchema = z.object({
  kind: z.enum(["prep", "jlpt", "jft", "class", "quiz"]),
  reveal: z.enum(REVEALS),
  aids: z.array(z.enum(AIDS)),
  parts: z.array(z.object({ key: z.string(), ja: z.string(), n: z.number() })),
  opened: z.array(z.string()),
  guard: z.object({ on: z.boolean(), full: z.boolean(), leave: z.boolean(), copy: z.boolean(), limit: z.number(), after: z.enum(["record", "submit"]) }).optional(),
});
export type SessionRules = z.infer<typeof sessionRulesSchema>;
/** null = sesi yang dibuat tanpa menu ini, kebiasaan ruangnya tetap. */
export function sessionRules(s: PracticeSession): SessionRules | null {
  const r = sessionRulesSchema.safeParse(s.config.rules);
  return r.success ? r.data : null;
}
/** Bagian yang memuat soal ini, menurut urutan soal di server. */
export function partOfItem(rules: SessionRules, item: SessionItem) {
  let end = 0;
  return rules.parts.find((p) => item.position <= (end += p.n)) ?? null;
}
