/** Kuis berbantuan AI di Tambah Materi (docs/131): bentuk data /admin/quizzes. Khusus akun official. */
import { z } from "zod";
import { categorySchema } from "@/lib/schemas";

export const QUIZ_URL = "/admin/quizzes";
const exam = z.enum(["jlpt", "jft"]);
export type QuizExam = z.infer<typeof exam>;

export const quizSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  exam,
  jlpt_level: z.number(),
  category: categorySchema,
  status: z.enum(["writing", "draft", "failed", "published", "withdrawn"]),
  total: z.number(),
  checked: z.number(),
  published: z.number(),
  updated_at: z.string(),
});
export type QuizSummary = z.infer<typeof quizSummarySchema>;

export const quizItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  prompt_ja: z.string(),
  passage_ja: z.string(),
  stem_ja: z.string(),
  target_text: z.string(),
  options: z.array(z.string()),
  answer: z.number(),
  translation_id: z.string(),
  explanation_id: z.string(),
  option_notes: z.array(z.string()),
  key_point: z.string(),
  by_ai: z.boolean(),
  edited: z.boolean(),
  checked: z.boolean(),
  key_check: z.object({ state: z.enum(["none", "match", "differ"]), answer: z.number().nullable(), others: z.array(z.number()), problem: z.string() }),
  full_ja: z.string().nullable(),
  audio: z.object({ asset_id: z.string(), seconds: z.number() }).nullable(),
  issues: z.array(z.object({ level: z.enum(["error", "warn"]), code: z.string() })),
  question_id: z.string().nullable(),
});
export type QuizItem = z.infer<typeof quizItemSchema>;

export const quizSchema = quizSummarySchema.extend({
  kinds: z.array(z.string()),
  topic: z.string(),
  source_title: z.string().nullable(),
  wanted: z.number(),
  voicing: z.boolean(),
  error: z.string().nullable(),
  model: z.string().nullable(),
  record_id: z.string().nullable(),
  items: z.array(quizItemSchema),
});
export type Quiz = z.infer<typeof quizSchema>;

export const quizSetupSchema = z.object({ ai: z.boolean(), voice: z.boolean(), kinds: z.record(z.string(), z.record(z.string(), z.array(z.string()))) });
export type QuizSetup = z.infer<typeof quizSetupSchema>;
export const quizListSchema = z.array(quizSummarySchema);
export const shelfSchema = z.array(z.object({ exam, level: z.number().nullable(), category: categorySchema, questions: z.number() }));
export type Shelf = z.infer<typeof shelfSchema>;

export const hasError = (x: QuizItem) => x.issues.some((i) => i.level === "error");
/** Soal yang boleh ditandai sekaligus: kuncinya cocok dan tidak ada catatan apa pun. */
export const isGood = (x: QuizItem) => !x.question_id && !x.checked && x.key_check.state === "match" && !x.issues.length;
export const isReady = (x: QuizItem) => !x.question_id && x.checked && !hasError(x);
