/** Bentuk data halaman Persiapan per kategori (docs/129), sama dengan PrepOut dan PrepMissesOut di backend/app/schemas/practice.py. */
import { z } from "zod";
import { sessionItemSchema } from "./practice-schemas";
import { categorySchema } from "./schemas";

const rowSchema = z.object({ category: categorySchema, mondai: z.string(), alone: z.number(), helped: z.number(), again: z.number(), fresh: z.number() });
const analysisSchema = z.object({
  bars: z.array(z.object({ key: z.string(), right: z.number(), total: z.number() })),
  picks: z.array(z.object({ key: z.string(), other: z.string().nullable(), kind: z.string().nullable(), wrong: z.number(), total: z.number(), note: z.string().nullable(), ids: z.array(z.string()) })),
  times: z.array(z.object({ mondai: z.string(), seconds: z.number(), count: z.number() })),
  heard: z.array(z.object({ mondai: z.string(), once: z.number(), twice: z.number(), script: z.number(), wrong: z.number() })),
});
export type PrepAnalysis = z.infer<typeof analysisSchema>;
export type PrepPick = PrepAnalysis["picks"][number];
export type PrepCount = z.infer<typeof rowSchema>;

export const prepSchema = z.object({ exam: z.enum(["jlpt", "jft"]), level: z.number(), rows: z.array(rowSchema), analysis: z.record(z.string(), analysisSchema) });
export type PrepOverview = z.infer<typeof prepSchema>;
export const prepMissesSchema = z.object({ total: z.number(), items: z.array(sessionItemSchema), mondai: z.record(z.string(), z.string()) });
export type PrepMisses = z.infer<typeof prepMissesSchema>;
export const prepSessionSchema = z.object({ session_id: z.string(), question_id: z.string() });
