"use client";

/**
 * Data Dokkai (読解) bersama untuk halaman utama, Artikel & Bacaan, dan kelas. Semua data nyata:
 * - Materi: katalog Learning Materials (GET /learning-materials/catalog?level=N), hanya materi published
 *   yang punya soal kategori "reading". "Semua" = gabungan N5 sampai N1.
 * - Progres: sesi Learning Materials kategori reading milik learner (GET /practice/sessions).
 * Tidak ada angka contoh dari mockup.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { sessionBriefSchema, type SessionBrief } from "@/lib/practice-schemas";
import { learningCatalogSchema, type LearningCatalog } from "@/lib/question-bank-schemas";

export const DOKKAI_LEVELS = [5, 4, 3, 2, 1] as const;
export type DokkaiLevel = 0 | 1 | 2 | 3 | 4 | 5; // 0 = Semua
export const LEVEL_KEY = "manabi.reading.level";

export type ReadingMaterial = LearningCatalog["materials"][number] & { level: number; readingCount: number };

export function readSavedLevel(allowAll = true): DokkaiLevel | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("level");
  const raw = fromUrl ?? window.localStorage.getItem(LEVEL_KEY);
  if (raw === null) return null;
  const n = Number(raw);
  if (n >= 1 && n <= 5) return n as DokkaiLevel;
  if (allowAll && n === 0) return 0;
  return null;
}

export function saveLevel(l: DokkaiLevel) {
  try {
    window.localStorage.setItem(LEVEL_KEY, String(l));
  } catch {
    /* localStorage diblokir */
  }
}

type CatalogState = { key: string; items: ReadingMaterial[]; error: boolean };

/** Kategori soal Learning Materials yang punya halaman ekosistem sendiri (Dokkai = reading, Grammar = grammar,
 * Choukai = listening, Kanji = kanji, Vocabulary = vocabulary). */
export type CatalogCategory = "reading" | "grammar" | "listening" | "kanji" | "vocabulary";

/**
 * Materi published untuk satu level (1..5) atau semua level (0) yang punya soal kategori `category`.
 * `readingCount` = jumlah soal kategori itu (nama lama dipertahankan untuk Dokkai). null = sedang memuat.
 */
export function useCategoryMaterials(level: DokkaiLevel, category: CatalogCategory) {
  const key = `${category}|${level}`;
  const [state, setState] = useState<CatalogState | null>(null);
  useEffect(() => {
    let alive = true;
    const levels = level === 0 ? [...DOKKAI_LEVELS] : [level];
    Promise.all(levels.map((l) => api(`/learning-materials/catalog?level=${l}`, learningCatalogSchema).then((c) => ({ l, c }))))
      .then((rows) => {
        if (!alive) return;
        const items: ReadingMaterial[] = [];
        for (const { l, c } of rows)
          for (const m of c.materials) {
            const n = m.category_counts[category] ?? 0;
            if (n > 0) items.push({ ...m, level: l, readingCount: n });
          }
        setState({ key, items, error: false });
      })
      .catch(() => alive && setState({ key, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [key, level, category]);
  if (!state || state.key !== key) return null;
  return state;
}

/** Materi 読解 untuk satu level (1..5) atau semua level (0). null = sedang memuat. */
export function useReadingMaterials(level: DokkaiLevel) {
  return useCategoryMaterials(level, "reading");
}

export type DokkaiSessionBrief = SessionBrief & { dokkaiLevel: number };

/** Sesi latihan Learning Materials milik learner untuk satu kategori saja, terbaru dulu. */
export function useCategorySessions(category: CatalogCategory) {
  const [state, setState] = useState<{ items: DokkaiSessionBrief[]; error: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    const title = new RegExp(`^Learning Materials N([1-5]): ${category}$`);
    api("/practice/sessions?limit=100", z.array(sessionBriefSchema))
      .then((all) => {
        if (!alive) return;
        const items: DokkaiSessionBrief[] = [];
        for (const s of all) {
          const m = title.exec(s.title);
          if (m) items.push({ ...s, dokkaiLevel: Number(m[1]) });
        }
        setState({ items, error: false });
      })
      .catch(() => alive && setState({ items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [category]);
  return state;
}

/** Sesi latihan Dokkai milik learner (kategori reading saja), terbaru dulu. */
export function useDokkaiSessions() {
  return useCategorySessions("reading");
}

/** Materi kategori JFT: materi 読解 nyata yang judul atau foldernya memuat "JFT" (tidak ada label JFT terpisah di backend). */
export function isJftMaterial(m: { title: string; folder_path?: string | null }) {
  return /\bjft\b/i.test(`${m.title} ${m.folder_path ?? ""}`);
}
