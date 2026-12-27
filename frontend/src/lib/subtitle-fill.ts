/** Pelengkap subtitle 12 bahasa (docs/152): bentuk data /admin/subtitles. Khusus akun official. */
import { z } from "zod";

export const FILL_URL = "/admin/subtitles";
export const fillSchema = z.object({
  ai: z.boolean(),
  on: z.boolean(),
  items: z.number(),
  langs: z.array(z.object({ lang: z.string(), done: z.number(), total: z.number() })),
  gaps: z.array(z.object({ id: z.string(), kind: z.enum(["video", "script"]), title: z.string(), langs: z.array(z.string()) })),
  calls: z.number(),
  used: z.number(),
  limit: z.number(),
  paused_until: z.string().nullable(),
  error: z.string().nullable(),
});
export type Fill = z.infer<typeof fillSchema>;
