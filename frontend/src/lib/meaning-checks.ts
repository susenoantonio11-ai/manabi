/** Arti dari AI yang diperiksa akun official (docs/183): bentuk data /admin/meanings. */
import { z } from "zod";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";

export const MEANING_URL = "/admin/meanings";
export const MEANING_PAGE = 50;
export const MEANING_KINDS = ["kanji", "word", "sentence"] as const;
export type MeaningKind = (typeof MEANING_KINDS)[number];
/** Arti Inggris dari kamus, jadi tidak diperiksa di sini. */
export const MEANING_LANGS = TRANSLATE_LANGS.filter((l) => l.code !== "en");

const kind = z.enum(MEANING_KINDS);
export const meaningOverviewSchema = z.object({ langs: z.record(z.string(), z.number()), cells: z.array(z.object({ kind, level: z.number(), open: z.number(), done: z.number() })) });
export type MeaningOverview = z.infer<typeof meaningOverviewSchema>;

const itemSchema = z.object({ kind, ja: z.string(), reading: z.string(), level: z.number(), text: z.string(), english: z.string().nullable() });
export type MeaningItem = z.infer<typeof itemSchema>;
export const meaningPageSchema = z.object({ total: z.number(), items: z.array(itemSchema) });
export type MeaningPage = z.infer<typeof meaningPageSchema>;
export const meaningCheckSchema = z.object({ checked: z.number(), changed: z.number() });

export const allOpen = (d: MeaningOverview) => Object.values(d.langs).reduce((a, n) => a + n, 0);
