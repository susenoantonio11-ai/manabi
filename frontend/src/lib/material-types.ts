/**
 * Jenis materi video Sensei di Add Material (docs/81). KODE TETAP dari user 2026-12-23, jangan diubah dan jangan dipakai ulang
 * untuk jenis lain: KK kosakata, BP bunpou, KJ kanji, DK dokkai, CK choukai, KW kaiwa.
 */
import type { Destination } from "@/lib/material-destinations";

export type MaterialKind = "grammar" | "kanji" | "vocabulary" | "reading" | "listening" | "kana" | "conversation" | "question";
export type MaterialProgram = Destination["program"];

export const MATERIAL_CODES: Partial<Record<MaterialKind, string>> = {
  vocabulary: "KK",
  grammar: "BP",
  kanji: "KJ",
  reading: "DK",
  listening: "CK",
  conversation: "KW",
};
export const MATERIAL_JA: Record<MaterialKind, string> = {
  grammar: "文法",
  kanji: "漢字",
  vocabulary: "語彙",
  reading: "読解",
  listening: "聴解",
  kana: "ひらがな・カタカナ",
  conversation: "会話",
  question: "問題",
};

/** Jenis materi yang ada di tiap program. */
export const PROGRAM_KINDS: Record<MaterialProgram, MaterialKind[]> = {
  jlpt: ["grammar", "kanji", "vocabulary", "reading", "listening", "conversation", "question"],
  jft: ["grammar", "kanji", "vocabulary", "reading", "listening", "conversation"],
  foundation: ["kana"],
};

/** Jenis khusus, id sama dengan services/lesson_material.py. */
export const MATERIAL_CATEGORIES: Partial<Record<MaterialKind, string[]>> = {
  reading: ["short", "mid", "long", "info"],
  listening: ["task", "point", "gist", "utterance", "quick", "integrated"],
  conversation: ["greeting", "shopping", "restaurant", "office", "hospital", "transport", "home", "phone", "school", "emergency", "other"],
};

const BY_PREFIX: Record<string, MaterialKind> = { grammar: "grammar", kanji: "kanji", vocab: "vocabulary", passage: "reading", article: "reading", choukai: "listening", question: "question" };

/** Jenis materi dari kuncinya. source = jenis yang dicatat server (materi tulisan guru). null = tidak diketahui. */
export function kindOfKey(key: string, source?: string | null): MaterialKind | null {
  const [head, rest = ""] = key.split(":");
  if (BY_PREFIX[head]) return BY_PREFIX[head];
  if (head === "lesson") {
    if (rest.startsWith("intro-")) return "kana";
    if (rest.startsWith("reading-")) return "reading";
    if (rest.startsWith("choukai-")) return "listening";
    const cls = rest.match(/^jft-(grammar|vocabulary|reading|choukai|kanji)-/)?.[1];
    return cls === "choukai" ? "listening" : ((cls as MaterialKind | undefined) ?? null);
  }
  return source && source in MATERIAL_JA ? (source as MaterialKind) : null;
}
export const materialCode = (key: string, source?: string | null) => MATERIAL_CODES[kindOfKey(key, source) ?? "question"] ?? null;
