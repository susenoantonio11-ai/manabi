/** Penjelasan jawaban yang belum ada (docs/134): bentuk data /admin/explanations. Khusus akun official. */
import { z } from "zod";
import { categorySchema } from "@/lib/schemas";

export const WHY_URL = "/admin/explanations";
const exam = z.enum(["jlpt", "jft"]);

const cellSchema = z.object({
  exam,
  level: z.number().nullable(),
  category: categorySchema,
  total: z.number(),
  missing: z.number(),
  todo: z.number(),
  open: z.number(),
  no_script: z.number(),
  no_passage: z.number(),
});
export type WhyCell = z.infer<typeof cellSchema>;
export const whyOverviewSchema = z.object({ ai: z.boolean(), cells: z.array(cellSchema), working: z.number(), ready: z.number(), failed: z.number(), error: z.string().nullable() });
export type WhyOverview = z.infer<typeof whyOverviewSchema>;

export const whyDraftSchema = z.object({
  question_id: z.string(),
  code: z.string(),
  exam,
  level: z.number().nullable(),
  category: categorySchema,
  question_type: z.string().nullable(),
  prompt_ja: z.string(),
  passage_ja: z.string(),
  stem_ja: z.string(),
  target_text: z.string(),
  options: z.array(z.string()),
  answer: z.number(),
  image_asset_id: z.string().nullable(),
  audio_asset_id: z.string().nullable(),
  audio_start_ms: z.number().nullable(),
  audio_end_ms: z.number().nullable(),
  explanation_id: z.string(),
  translation_id: z.string(),
  option_notes: z.array(z.string()),
  key_point: z.string(),
  has_translation: z.boolean(),
  by_ai: z.boolean(),
  edited: z.boolean(),
  changed: z.boolean(),
  wrong: z.number(),
  key_check: z.object({ state: z.enum(["none", "match", "differ"]), answer: z.number().nullable(), others: z.array(z.number()), problem: z.string() }),
});
export type WhyDraft = z.infer<typeof whyDraftSchema>;
export const whyPageSchema = z.object({ total: z.number(), good: z.array(z.string()), items: z.array(whyDraftSchema) });
export type WhyPage = z.infer<typeof whyPageSchema>;
export const whyApproveSchema = z.object({ approved: z.number(), skipped: z.array(z.object({ question_id: z.string(), code: z.enum(["gone", "changed", "empty", "has_explanation"]) })) });

export const sumOf = (cells: WhyCell[], key: "total" | "missing" | "todo" | "open" | "no_script" | "no_passage") => cells.reduce((n, c) => n + c[key], 0);
