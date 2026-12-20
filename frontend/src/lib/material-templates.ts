/**
 * Learning Material Template (docs/50). Template hanya mengatur struktur isi satu materi: subjek awal dan
 * blok editor untuk "Create manually". Template TIDAK mengubah layout halaman kelas (Classroom Layout Template
 * adalah sistem terpisah dan belum ada di backend) dan tidak disimpan sebagai data baru di server.
 */
import type { Category } from "@/lib/content-studio-schemas";

export type TemplateId = "video" | "listening" | "reading" | "grammar" | "vocabulary" | "kanji" | "quiz" | "custom";
export type BlockId = "objective" | "outline" | "passage" | "translation" | "pattern" | "explanation" | "examples" | "words" | "kanji" | "script" | "questions" | "content";
export type MaterialTemplate = {
  id: TemplateId;
  subject: Category | "auto";
  /** jenis file utama yang paling cocok (hanya petunjuk, tidak membatasi upload) */
  expects: ("video" | "audio" | "document")[];
  blocks: BlockId[];
};

export const TEMPLATES: MaterialTemplate[] = [
  { id: "video", subject: "auto", expects: ["video"], blocks: ["objective", "outline", "explanation", "questions"] },
  { id: "listening", subject: "listening", expects: ["audio", "video"], blocks: ["objective", "script", "words", "questions"] },
  { id: "reading", subject: "reading", expects: ["document"], blocks: ["objective", "passage", "translation", "words", "questions"] },
  { id: "grammar", subject: "grammar", expects: ["document"], blocks: ["objective", "pattern", "explanation", "examples", "questions"] },
  { id: "vocabulary", subject: "vocabulary", expects: ["document"], blocks: ["objective", "words", "examples", "questions"] },
  { id: "kanji", subject: "kanji", expects: ["document"], blocks: ["objective", "kanji", "examples", "questions"] },
  { id: "quiz", subject: "auto", expects: ["document"], blocks: ["objective", "questions"] },
  { id: "custom", subject: "auto", expects: ["document", "audio", "video"], blocks: ["objective", "content"] },
];

export const findTemplate = (id: string | null | undefined) => TEMPLATES.find((x) => x.id === id) ?? TEMPLATES[0];

/** Blok yang isinya teks Jepang (diberi lang="ja" di editor dan preview). */
export const JA_BLOCKS: BlockId[] = ["passage", "pattern", "examples", "words", "kanji", "script", "questions"];
