import { z } from "zod";

/** JLPT Hub (GET /jlpt/overview). Level 1 = N1 .. 5 = N5. Semua angka dari data nyata, null = belum ada data. */
export const examSessionSchema = z.object({
  id: z.string(),
  exam_date: z.string(),
  label: z.string(),
  levels: z.array(z.number().int()),
  source_url: z.string().nullable(),
  note: z.string().nullable(),
});
export type ExamSession = z.infer<typeof examSessionSchema>;

const historySchema = z.object({
  id: z.string(),
  kind: z.enum(["practice", "mock", "choukai"]),
  title: z.string(),
  level: z.number().int().nullable(),
  status: z.string(),
  started_at: z.string(),
  submitted_at: z.string().nullable(),
  total: z.number().int(),
  answered: z.number().int(),
  correct: z.number().int().nullable(),
  score_pct: z.number().nullable(),
  duration_s: z.number().int().nullable(),
  href: z.string(),
});
export type JlptHistory = z.infer<typeof historySchema>;

export const jlptOverviewSchema = z.object({
  level: z.number().int(),
  target_level: z.number().int().nullable(),
  target_source: z.string().nullable(),
  target_exam_date: z.string().nullable(),
  timezone: z.string(),
  today: z.string(),
  countdown: z.object({
    status: z.enum(["upcoming", "today", "past", "unconfirmed"]),
    exam_date: z.string().nullable().optional(),
    days_left: z.number().int().nullable().optional(),
    label: z.string().nullable().optional(),
    source: z.string().nullable().optional(),
    source_url: z.string().nullable().optional(),
    milestone: z.number().int().nullable().optional(),
    next_session: examSessionSchema.nullable().optional(),
  }),
  levels: z.array(
    z.object({
      level: z.number().int(),
      materials: z.number().int(),
      questions: z.number().int(),
      vocab_total: z.number().int(),
      vocab_mastered: z.number().int(),
      kanji_total: z.number().int(),
      kanji_mastered: z.number().int(),
      grammar_total: z.number().int(),
      grammar_mastered: z.number().int(),
      choukai_materials: z.number().int(),
      progress_pct: z.number().nullable(),
    }),
  ),
  modules: z.array(
    z.object({
      key: z.string(),
      total: z.number().int(),
      done: z.number().int().nullable(),
    }),
  ),
  competency: z.array(
    z.object({
      key: z.string(),
      answered: z.number().int(),
      correct: z.number().int(),
      accuracy_pct: z.number().nullable(),
    }),
  ),
  readiness: z.object({
    pct: z.number().nullable(),
    answered: z.number().int(),
    min_answers: z.number().int(),
    status: z.string(),
  }),
  last_activity: historySchema.nullable(),
  history: z.array(historySchema),
  recommendation: z.object({
    status: z.string(),
    weakest: z.array(z.string()),
    untouched: z.array(z.string()),
  }),
  sessions: z.array(examSessionSchema),
  has_plan: z.boolean(),
});
export type JlptOverview = z.infer<typeof jlptOverviewSchema>;

/** Jendela pengingat ujian: 30, 14, 7, 3, 1 hari sebelum tanggal ujian. */
export const EXAM_MILESTONES = [1, 3, 7, 14, 30] as const;
export function milestoneFor(daysLeft: number): number | null {
  return EXAM_MILESTONES.find((m) => daysLeft >= 1 && daysLeft <= m) ?? null;
}

/** Selisih hari berbasis tanggal kalender (YYYY-MM-DD), tanpa jam, supaya tidak meleset satu hari. */
export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.UTC(
    +fromIso.slice(0, 4),
    +fromIso.slice(5, 7) - 1,
    +fromIso.slice(8, 10),
  );
  const b = Date.UTC(
    +toIso.slice(0, 4),
    +toIso.slice(5, 7) - 1,
    +toIso.slice(8, 10),
  );
  return Math.round((b - a) / 86_400_000);
}
