import { z } from "zod";

export const readerTokenSchema = z.object({ s: z.string(), r: z.string().nullable().optional() });
export const readerSchema = z.object({
  sentences: z.array(z.object({ para: z.number(), ja: z.string(), tokens: z.array(readerTokenSchema), translation: z.string().nullable() })),
  analyzer: z.string(),
});
export type ReaderOut = z.infer<typeof readerSchema>;

export const explanationSchema = z.object({
  summary: z.string(),
  question_type: z.string(),
  grammar: z.array(z.object({ pattern: z.string(), meaning: z.string(), in_text: z.string(), explanation: z.string() })),
  vocabulary: z.array(z.object({ word: z.string(), reading: z.string(), meaning: z.string() })),
  tips: z.array(z.string()),
  strategy: z.string(),
});
export type Explanation = z.infer<typeof explanationSchema>;
