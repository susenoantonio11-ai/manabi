import { z } from "zod";
import { answerOriginSchema } from "./question-schemas";
import { categorySchema } from "./schemas";

export const practiceCountSchema = z.object({ matching: z.number() });

const estimateSectionSchema = z.object({
  section: z.string(),
  total: z.number(),
  correct: z.number(),
  scaled_estimate: z.number().nullable(),
  meets_sectional_19: z.boolean(),
  // v2 (Mock per level)
  key: z.string().optional(),
  tested: z.boolean().optional(),
  max: z.number().optional(),
  min: z.number().optional(),
  meets_min: z.boolean().optional(),
});

const aiAnalysisSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  recommendations: z.array(z.object({ title: z.string(), detail: z.string(), category: z.string() })),
  model: z.string().optional(),
  generated_at: z.string().optional(),
});
export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

const estimateSchema = z
  .object({
    sections: z.array(estimateSectionSchema),
    max_per_section: z.number(),
    official_pass_total: z.number(),
    official_sectional_min: z.number(),
    listening_tested: z.boolean(),
    disclaimer: z.string(),
    version: z.number().optional(),
    level: z.number().optional(),
    total_estimate: z.number().optional(),
    total_max: z.number().optional(),
    pass_total: z.number().optional(),
    all_sections_tested: z.boolean().optional(),
    verdict: z.enum(["pass", "fail", "undetermined"]).optional(),
    weakest_category: z.string().nullable().optional(),
    recommendations: z
      .array(z.object({ category: z.string(), title: z.string(), detail: z.string(), href: z.string(), accuracy_pct: z.number() }))
      .optional(),
    ai: aiAnalysisSchema.optional(),
  })
  .nullable();
export type Estimate = NonNullable<z.infer<typeof estimateSchema>>;

export const timerSchema = z.object({
  status: z.string(),
  current: z.number(),
  remaining_seconds: z.number().nullable(),
  sections: z.array(
    z.object({
      key: z.string(),
      title: z.string(),
      categories: z.array(z.string()),
      limit_s: z.number(),
      used_s: z.number(),
      remaining_s: z.number(),
      status: z.enum(["pending", "active", "done"]),
    }),
  ),
});
export type MockTimer = z.infer<typeof timerSchema>;

const mockFolderSchema = z.object({ id: z.string(), name: z.string(), jlpt_level: z.number().nullable(), questions: z.number() });

const mockBlueprintSchema = z.object({
  level: z.number(),
  timed_sections: z.array(z.object({ key: z.string(), title: z.string(), categories: z.array(categorySchema), official_minutes: z.number() })),
  scoring_sections: z.array(z.object({ key: z.string(), title: z.string(), categories: z.array(z.string()), max: z.number(), min: z.number() })),
  pass_total: z.number(),
  total_max: z.number(),
  target: z.record(z.string(), z.number()),
  official_total_minutes: z.number(),
});
export type MockBlueprint = z.infer<typeof mockBlueprintSchema>;
export const mockBlueprintsSchema = z.object({ version: z.string(), levels: z.array(mockBlueprintSchema) });

export const participantsSchema = z.object({ display_name: z.string(), others_active: z.number() });

export const REPORT_REASONS = ["text", "answer", "audio", "furigana", "other"] as const;
export const questionReportSchema = z.object({
  id: z.string(),
  question_id: z.string(),
  code: z.string(),
  stem_ja: z.string(),
  reason: z.enum(REPORT_REASONS),
  note: z.string().nullable(),
  created_at: z.string(),
});
export type QuestionReport = z.infer<typeof questionReportSchema>;

export const mockAvailabilitySchema = z.object({
  level: z.number(),
  blueprint: mockBlueprintSchema,
  by_category: z.record(z.string(), z.number()),
  total: z.number(),
  listening_without_audio: z.number(),
  unleveled: z.number(),
  folders: z.array(mockFolderSchema),
  documents: z.array(z.object({ id: z.string(), filename: z.string(), folder_name: z.string().nullable(), questions: z.number() })),
  audio_folders: z.array(mockFolderSchema),
});
export type MockAvailability = z.infer<typeof mockAvailabilitySchema>;

export const sessionBriefSchema = z.object({
  id: z.string(),
  kind: z.string(),
  mode: z.string(),
  status: z.enum(["in_progress", "submitted", "expired", "abandoned"]),
  started_at: z.string(),
  submitted_at: z.string().nullable(),
  time_limit_seconds: z.number().nullable(),
  total_questions: z.number(),
  answered: z.number(),
  correct_count: z.number().nullable(),
  title: z.string(),
  estimated_result: estimateSchema,
  level: z.number().nullable().optional(),
  source: z.string().nullable().optional(),
});
export type SessionBrief = z.infer<typeof sessionBriefSchema>;

/** Riwayat latihan satu kelas (GET /practice/class-history). */
export const classHistorySchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: z.string(),
      last_at: z.string(),
      answered: z.number(),
      total: z.number(),
      minutes: z.number().nullable(),
      score_pct: z.number().nullable(),
    }),
  ),
  average_pct: z.number().nullable(),
});

export const sessionItemSchema = z.object({
  position: z.number(),
  question_id: z.string(),
  code: z.string(),
  section: z.string().nullable(),
  marked: z.boolean(),
  category: categorySchema,
  question_type: z.string().nullable(),
  prompt_ja: z.string().nullable(),
  passage_ja: z.string().nullable(),
  passage_id: z.string().nullable().optional(),
  stem_ja: z.string(),
  target_text: z.string().nullable(),
  options: z.array(z.object({ id: z.string(), position: z.number(), text_ja: z.string() })),
  furigana: z.record(z.string(), z.unknown()).nullable(),
  answer: z
    .object({ selected_option_id: z.string().nullable(), is_correct: z.boolean().nullable(), correct_option_id: z.string().nullable(), time_spent_ms: z.number().nullable().optional() })
    .nullable(),
  revealed: z.boolean(),
  answer_origin: answerOriginSchema.nullable(),
  explanation: z.string().nullable(),
  translation_id: z.string().nullable(),
  audio_asset_id: z.string().nullable().optional(),
  audio_start_ms: z.number().nullable().optional(),
  audio_end_ms: z.number().nullable().optional(),
  image_asset_id: z.string().nullable().optional(),
  transcript_ja: z.string().nullable().optional(),
  // Sumber materi soal (Learning Material / koleksi Question Bank) untuk Roadmap Kelas per sumber
  source_id: z.string().nullable().optional(),
  source_title: z.string().nullable().optional(),
  // Jawaban salah yang sudah dijawab benar setelah sesi ini (docs/120)
  recovered: z.boolean().default(false),
  // Pola grammar soal, terisi setelah jawabannya dibuka (docs/125)
  grammar_id: z.string().nullable().optional(),
  grammar_ja: z.string().nullable().optional(),
  grammar_meaning: z.record(z.string(), z.string()).nullable().optional(),
  // Alasan singkat dari penjelasan yang tersimpan: catatan pilihan yang benar, catatan pilihan siswa, dan poin kunci
  why_key: z.string().nullable().optional(),
  why_mine: z.string().nullable().optional(),
  why_points: z.array(z.string()).optional(),
  /** Catatan setiap pilihan (docs/127), kuncinya id pilihan. */
  why_options: z.record(z.string(), z.string()).optional(),
});
export type SessionItem = z.infer<typeof sessionItemSchema>;

export const sessionSchema = sessionBriefSchema.extend({
  instant_feedback: z.boolean(),
  remaining_seconds: z.number().nullable(),
  config: z.record(z.string(), z.unknown()),
  items: z.array(sessionItemSchema),
  breakdown: z
    .array(z.object({ category: z.string(), section: z.string().nullable(), total: z.number(), correct: z.number(), answered: z.number() }))
    .nullable(),
  timer: timerSchema.nullable().optional(),
  // Analisis Hasil Ujian simulasi JLPT dan JFT, null = belum dibuat
  analysis: aiAnalysisSchema.nullable().optional(),
});
export type PracticeSession = z.infer<typeof sessionSchema>;

export const PRACTICE_MODES = [
  { value: "learning", label: "Belajar", desc: "Kunci dan penjelasan langsung muncul setelah menjawab." },
  { value: "exam", label: "Ujian", desc: "Jawaban bisa diganti, hasil keluar setelah dikumpulkan. Bisa pakai timer." },
  { value: "review", label: "Review", desc: "Soal yang jatuh tempo SRS atau terakhir dijawab salah." },
  { value: "random", label: "Acak", desc: "Campuran acak dari semua soal yang cocok filter." },
  { value: "bookmark", label: "Bookmark", desc: "Hanya soal yang kamu bookmark." },
] as const;

export function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// ------------------------------------------------------------------ Ruang Belajar (docs/127)

export type StudyState = "alone" | "helped" | "again";
/** config.study: bantuan yang dipakai dan hasil terakhir per soal. */
export type Study = Record<string, { help?: boolean; state?: StudyState }>;
export const studyHintsSchema = z.object({
  hints: z.array(z.object({ kind: z.enum(["look", "point", "strike"]), text: z.string().nullable(), option_id: z.string().nullable() })),
  total: z.number(),
});
export type StudyHints = z.infer<typeof studyHintsSchema>;
export const studyScriptSchema = z.object({ text: z.string().nullable() });
