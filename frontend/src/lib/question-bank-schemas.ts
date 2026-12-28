import { z } from "zod";

/** Hasil Save Content Studio dan katalog Learning Materials per kategori. Data nyata dari API. */
export const saveOutSchema = z.object({ record_id: z.string(), created: z.boolean(), version: z.number() });

export const learningCatalogSchema = z.object({
  level: z.number(),
  levels: z.array(z.object({ level: z.number(), materials: z.number(), questions: z.number() })),
  categories: z.record(z.string(), z.number()),
  materials: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      kind: z.enum(["material", "collection"]).default("material"),
      folder_path: z.string().nullable(),
      category_counts: z.record(z.string(), z.number()),
      question_total: z.number(),
      jlpt_level: z.number().nullable().optional(),
      source: z.enum(["document", "media"]).optional(),
      file_type: z.string().nullable().optional(),
      source_note: z.string().nullable().optional(),
      published_at: z.string().nullable().optional(),
    }),
  ),
  category_materials: z.record(z.string(), z.number()).optional(),
  query: z.string().nullable().optional(),
});
export type LearningCatalog = z.infer<typeof learningCatalogSchema>;

export const catalogSessionSchema = z.object({ session_id: z.string(), resumed: z.boolean(), total_questions: z.number() });
