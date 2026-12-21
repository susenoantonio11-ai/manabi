/**
 * Kategori Choukai Learning (paket ~/Downloads/MANABI_Choukai_Learning_Package, user 2026-12-21, docs/54).
 * Choukai Learning = pusat listening PRAKTIS (komunikasi, kehidupan sehari-hari, tempat kerja), BUKAN simulasi JLPT.
 * Paket listening JLPT (template Mondai) pindah ke area JLPT: /course/jlpt/choukai.
 *
 * Tanpa skema baru: kategori dibaca dari metadata yang sudah ada pada paket yang dipublish (judul, deskripsi, sumber,
 * atau judul template Content Studio). Paket yang tidak memuat nama kategori mana pun dianggap paket JLPT. Pola yang
 * sama dengan kategori JFT di Dokkai/Choukai Practice ("JFT" di judul atau folder). Tidak pernah menebak.
 */
import type { CatalogItem } from "@/lib/choukai-schemas";

export type ChoukaiCategoryId = "daily" | "situational" | "workplace" | "video" | "practical" | "practice";

export type ChoukaiCategory = {
  id: ChoukaiCategoryId;
  /** Nama resmi kategori (sama di semua bahasa, seperti mockup). */
  name: string;
  ja: string;
  /** Kata kunci (huruf kecil) yang menandai paket sebagai kategori ini. */
  keywords: string[];
  /** Tautan kursus Introduce to Japanese yang relevan (modul NYATA di lib/intro-curriculum.ts). */
  introModule?: "m1";
};

export const CHOUKAI_CATEGORIES: ChoukaiCategory[] = [
  {
    id: "daily",
    name: "Daily Conversation",
    ja: "日常会話",
    keywords: ["daily conversation", "日常会話", "percakapan sehari-hari"],
    introModule: "m1",
  },
  {
    id: "situational",
    name: "Situational Listening",
    ja: "場面別聴解",
    keywords: ["situational listening", "場面別聴解", "場面別"],
  },
  {
    id: "workplace",
    name: "Workplace Japanese",
    ja: "職場の日本語",
    keywords: ["workplace japanese", "職場の日本語", "bahasa jepang tempat kerja"],
  },
  { id: "video", name: "Video Listening", ja: "動画聴解", keywords: ["video listening", "動画聴解"] },
  {
    id: "practical",
    name: "Practical Japanese",
    ja: "実用日本語",
    keywords: ["practical japanese", "実用日本語", "bahasa jepang praktis"],
    introModule: "m1",
  },
  { id: "practice", name: "Listening Practice", ja: "聴解練習", keywords: ["listening practice", "聴解練習"] },
];

export const choukaiCategory = (id: string | null | undefined) => CHOUKAI_CATEGORIES.find((c) => c.id === id) ?? null;

const haystack = (m: Pick<CatalogItem, "title" | "description" | "source_label">) =>
  `${m.title} ${m.description ?? ""} ${m.source_label ?? ""}`.toLowerCase();

/** Kategori praktis sebuah paket (kategori pertama yang cocok), atau null = paket JLPT / belum dikategorikan. */
export function categoryOf(m: Pick<CatalogItem, "title" | "description" | "source_label">): ChoukaiCategory | null {
  const h = haystack(m);
  return CHOUKAI_CATEGORIES.find((c) => c.keywords.some((k) => h.includes(k))) ?? null;
}

export const isPractical = (m: Pick<CatalogItem, "title" | "description" | "source_label">) => categoryOf(m) !== null;

/**
 * Tingkat belajar Choukai Learning. Data level yang ada hanya jlpt_level paket (1-5), jadi tingkat dikelompokkan dari
 * situ. Tidak ditulis padanan CEFR: menurut jlpt.jp padanan CEFR tergantung skor, bukan level.
 */
export type ChoukaiStage = "beginner" | "intermediate" | "upper" | "advanced";
export const CHOUKAI_STAGES: { id: ChoukaiStage; levels: number[]; range: string }[] = [
  { id: "beginner", levels: [5, 4], range: "N5–N4" },
  { id: "intermediate", levels: [3], range: "N3" },
  { id: "upper", levels: [2], range: "N2" },
  { id: "advanced", levels: [1], range: "N1" },
];

export const stageOf = (level: number | null) => CHOUKAI_STAGES.find((s) => level != null && s.levels.includes(level)) ?? null;
