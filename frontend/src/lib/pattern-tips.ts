/** コツ setiap pola (docs/153): bentuk data /admin/pattern-tips. Khusus akun official. */
import { z } from "zod";
import { patternTipSchema } from "@/lib/explainers";

export const TIP_URL = "/admin/pattern-tips";

const cellSchema = z.object({ level: z.number(), total: z.number(), live: z.number(), todo: z.number(), open: z.number(), thin: z.number() });
export type TipCell = z.infer<typeof cellSchema>;
const autoSchema = z.object({ on: z.boolean(), total: z.number(), todo: z.number(), self_only: z.number(), used: z.number(), limit: z.number(), size: z.number(), stage: z.number().nullable(), left: z.number(), paused_until: z.string().nullable(), error: z.string().nullable() });
export const tipOverviewSchema = z.object({ ai: z.boolean(), cells: z.array(cellSchema), jft: z.record(z.string(), z.string()), working: z.number(), ready: z.number(), failed: z.number(), error: z.string().nullable(), auto: autoSchema });
export type TipOverview = z.infer<typeof tipOverviewSchema>;

export const tipSchema = z.object({
  key: z.string(),
  pattern: z.string(),
  level: z.number().nullable(),
  meaning: z.string(),
  formation: z.string(),
  basis: z.string(),
  status: z.enum(["none", "queued", "writing", "failed", "ready", "done"]),
  content: patternTipSchema,
  live: patternTipSchema.nullable(),
  by_ai: z.boolean(),
  edited: z.boolean(),
  changed: z.boolean(),
  review: z.object({ state: z.enum(["none", "match", "differ"]), problem: z.string() }),
  error: z.string().nullable(),
});
export type Tip = z.infer<typeof tipSchema>;
export const tipPageSchema = z.object({ total: z.number(), good: z.array(z.string()), items: z.array(tipSchema) });
export type TipPage = z.infer<typeof tipPageSchema>;
export const tipApproveSchema = z.object({ approved: z.number(), skipped: z.array(z.object({ key: z.string(), code: z.enum(["gone", "changed", "empty"]) })) });
