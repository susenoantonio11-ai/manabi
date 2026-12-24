import { z } from "zod";
import { ApiError } from "@/lib/api";
import { uploadToS3 } from "@/lib/s3-upload";

/** Buku soal simulasi (docs/104), hanya admin. Sama dengan backend app/schemas/exam_books.py. */
export const EXAM_BOOKS_HOME = "/resources/exam-books";

const partSchema = z.object({
  document_id: z.string(),
  material_id: z.string().nullable(),
  part_no: z.number(),
  page_from: z.number(),
  page_to: z.number(),
  status: z.enum(["waiting", "reading", "review", "done", "failed"]),
  progress_pct: z.number(),
  candidates: z.number(),
  approved: z.number(),
  pending: z.number(),
  error_message: z.string().nullable(),
});
export type BookPart = z.infer<typeof partSchema>;

export const bookSchema = z.object({
  id: z.string(),
  title: z.string(),
  kind: z.string(),
  original_filename: z.string(),
  size_bytes: z.number(),
  page_count: z.number().nullable(),
  status: z.string(),
  error_message: z.string().nullable(),
  use_ai: z.boolean(),
  read_until: z.number(),
  published_at: z.string().nullable(),
  parts: z.array(partSchema),
  audio: z.array(z.object({ id: z.string(), title: z.string(), duration_seconds: z.number().nullable() })),
  by_section: z.record(z.string(), z.number()),
  needs_key: z.number(),
  needs_audio: z.number(),
});
export type ExamBook = z.infer<typeof bookSchema>;

export const booksSchema = z.object({
  ready: z.boolean(),
  max_mb: z.number(),
  max_pages: z.number(),
  chunk_mb: z.number(),
  ai_available: z.boolean(),
  items: z.array(bookSchema),
});
export type ExamBooks = z.infer<typeof booksSchema>;

export const bookQuestionsSchema = z.object({
  total: z.number(),
  items: z.array(
    z.object({
      id: z.string(),
      number: z.string().nullable(),
      section: z.string(),
      question_type: z.string().nullable(),
      prompt_ja: z.string().nullable(),
      prompt_i18n: z.record(z.string(), z.string()).nullable(),
      passage_ja: z.string().nullable(),
      stem_ja: z.string(),
      audio_asset_id: z.string().nullable(),
      image_asset_id: z.string().nullable(),
      source_page: z.number().nullable(),
      explanation: z.string().nullable(),
      options: z.array(z.object({ position: z.number(), text_ja: z.string(), image_asset_id: z.string().nullable(), is_correct: z.boolean() })),
    }),
  ),
});
export type BookQuestion = z.infer<typeof bookQuestionsSchema>["items"][number];

/** Kirim berkas besar per potongan, supaya koneksi yang putus tidak mengulang dari nol dan batas server tidak terlewati. */
export async function uploadInChunks(file: File, chunkMb: number, direct: boolean, onPct: (n: number) => void): Promise<string[]> {
  const size = chunkMb * 1024 * 1024;
  const n = Math.max(1, Math.ceil(file.size / size));
  const keys: string[] = [];
  for (let i = 0; i < n; i++) {
    const part = new File([file.slice(i * size, (i + 1) * size)], `${i + 1}.part`, { type: "application/octet-stream" });
    const step = (pct: number) => onPct(Math.min(99, Math.round(((i + pct / 100) / n) * 100)));
    keys.push(await withRetry(() => (direct ? sendDirect(part) : uploadToS3(part, "exam_book", step))));
    step(100);
  }
  return keys;
}

async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let left = 2; ; left--) {
    try {
      return await run();
    } catch (e) {
      if (!left) throw e;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function sendDirect(part: File): Promise<string> {
  const form = new FormData();
  form.append("file", part);
  const res = await fetch("/api/v1/exam-books/chunk", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return z.object({ key: z.string() }).parse(json).key;
}
