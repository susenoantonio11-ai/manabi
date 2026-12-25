/**
 * Menu Atur ujianmu (docs/130): satu menu untuk Persiapan, simulasi JLPT, simulasi JFT, ujian kelas, dan kuis. Susunan soal, jumlah
 * per jenis, dan waktunya selalu dihitung server. Di sini hanya bentuk pilihan dan jawabannya.
 */
import { z } from "zod";
import { EXAM_TYPES, SCALES, type ExamSettings, type ExamType, type Scale } from "@/lib/exam-room";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";

export const SETUP_KINDS = ["prep", ...EXAM_TYPES] as const;
export type SetupKind = "prep" | ExamType;
export const FOCUSES = ["weak", "wrong", "new", "marked"] as const;
export const AIDS = ["furigana", "translation", "dictionary", "reader"] as const;
export const REVEALS = ["each", "part", "end"] as const;
export const SOURCES = ["auto", "next", "pick"] as const;
export type Aid = (typeof AIDS)[number];

/** Halaman pengaturan dengan pilihan yang sudah terisi. */
export function examOptionsHref(type: SetupKind, opts: { exam?: "jlpt" | "jft"; level?: number | null; category?: Category | null; mine?: boolean } = {}) {
  const p = new URLSearchParams({ type });
  if (type === "prep" && opts.exam === "jft") p.set("exam", "jft");
  if (opts.level) p.set("level", String(opts.level));
  if (opts.category !== undefined && !isSim(type)) p.set("category", opts.category ?? "all");
  if (opts.mine) p.set("from", "saved");
  return `/exam/setup?${p}`;
}

// ------------------------------------------------------------------ pilihan

/** time: usual = seperti ujian, own = minutes, free = tanpa batas. */
export type Choice = {
  exam: "jlpt" | "jft";
  level: number;
  cat: Category | null;
  target: number;
  scale: Scale;
  count: number;
  /** Banyaknya soal diisi sendiri. */
  own: boolean;
  off: string[];
  focus: (typeof FOCUSES)[number][];
  time: "usual" | "own" | "free";
  minutes: number;
  audio: "once" | "free";
  aids: Aid[];
  reveal: (typeof REVEALS)[number];
  source: (typeof SOURCES)[number];
  packages: string[];
  unverified: boolean;
  ai: boolean;
};

export const isSim = (kind: SetupKind) => kind === "jlpt" || kind === "jft";
export const isRelaxed = (kind: SetupKind) => kind === "prep" || kind === "quiz";
export const isJftSetup = (kind: SetupKind, c: Choice) => kind === "jft" || (kind === "prep" && c.exam === "jft");
/** Banyaknya soal yang ditawarkan. Persiapan juga menawarkan jumlah di ujian aslinya, lihat exam-setup.tsx. */
export const COUNTS: Record<"prep" | "class" | "quiz", number[]> = { prep: [10, 20], class: [20, 40, 60], quiz: [10, 20, 30] };

/** Aturan yang dikembalikan tombol "Kembalikan ke awal". */
export const rulesOf = (kind: SetupKind, s: ExamSettings): Pick<Choice, "off" | "focus" | "time" | "minutes" | "audio" | "aids" | "reveal" | "source" | "packages" | "unverified" | "ai"> => ({
  off: [], focus: [], time: isRelaxed(kind) ? "free" : "usual", minutes: 0, audio: isRelaxed(kind) ? "free" : "once", aids: kind === "prep" ? [...AIDS] : [],
  reveal: isRelaxed(kind) ? "each" : "end", source: "auto", packages: [], unverified: s.unverified, ai: s.aiAnalysis,
});
export const firstChoice = (kind: SetupKind, s: ExamSettings): Choice => ({
  exam: "jlpt", level: s.level, cat: "grammar", target: 2, scale: kind === "jlpt" ? s.scale : "full", count: 20, own: false, ...rulesOf(kind, s),
});

const KEY = "manabi.exam.setup";
type Saved = Partial<Record<SetupKind, Partial<Choice>>>;
function readAll(): Saved {
  try {
    return (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Saved) ?? {};
  } catch {
    return {};
  }
}
/** Pilihan terakhir untuk jenis ini di perangkat ini. Paket dan bagian yang dimatikan tidak diingat, karena isinya berganti. */
export function readChoice(kind: SetupKind, s: ExamSettings): Choice {
  const base = firstChoice(kind, s);
  const old = readAll()[kind];
  if (!old) return base;
  return {
    ...base, ...old, off: [], packages: [],
    level: [1, 2, 3, 4, 5].includes(old.level ?? 0) ? old.level! : base.level,
    scale: old.scale && old.scale in SCALES ? old.scale : base.scale,
    aids: AIDS.filter((x) => (old.aids ?? base.aids).includes(x)),
    focus: FOCUSES.filter((x) => (old.focus ?? []).includes(x)),
    source: old.source === "next" ? "next" : "auto",
  };
}
export const isRemembered = (kind: SetupKind) => kind in readAll();
export function saveChoice(kind: SetupKind, c: Choice | null) {
  const all = readAll();
  if (c) all[kind] = c;
  else delete all[kind];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // penyimpanan diblokir: pilihannya berlaku sampai halaman ditutup
  }
}

export function setupBody(kind: SetupKind, c: Choice, seed: number) {
  return {
    kind, exam: c.exam, level: c.level, category: isSim(kind) ? null : c.cat, scale: c.scale, count: c.count, off: c.off, focus: c.focus,
    minutes: c.time === "own" && c.minutes ? c.minutes : null, no_limit: c.time === "free", audio: c.audio, aids: c.aids, reveal: c.reveal,
    source: c.source, package_ids: c.source === "pick" ? c.packages : [], unverified: c.unverified, ai_analysis: c.ai, seed,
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
});
export type SetupPlan = z.infer<typeof setupPlanSchema>;
export type SetupRow = SetupPlan["rows"][number];
const packageSchema = z.object({ id: z.string(), title: z.string(), folder: z.string().nullable(), questions: z.number(), answered: z.number(), done: z.boolean(), score: z.number().nullable() });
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
