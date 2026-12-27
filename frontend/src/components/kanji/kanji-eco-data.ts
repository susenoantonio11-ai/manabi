"use client";

/**
 * Data Kanji Master Class (/kanji dan kelasnya, /kanji/learn). Semua dari API Kanji Library yang sudah ada:
 * - GET /kanji-library/modules: kanji berlevel dikelompokkan per 50 (urut N5 -> N1, frekuensi, goresan).
 * - GET /kanji-library/modules/{n}: isi satu modul + status belajar learner.
 * - GET /kanji-library/overview: progres per level.
 * Tidak ada angka contoh: selama data belum datang, halaman menampilkan skeleton.
 */
import { useEffect, useState } from "react";
import type { z } from "zod";
import { api } from "@/lib/api";
import {
  KANJI_CHANGED_EVENT,
  kanjiCardListSchema,
  kanjiOverviewSchema,
  moduleDetailSchema,
  moduleListSchema,
  type KanjiModuleDetail,
  type KanjiModuleList,
  type KanjiOverview,
} from "@/lib/kanji-library-schemas";
import type { DokkaiLevel } from "@/components/reading/dokkai-data";

export const KANJI_LEVEL_KEY = "manabi.kanji.level";
export const KANJI_MODULE_KEY = "manabi.kanji.module";
export const KANJI_FURIGANA_KEY = "manabi.kanji.furigana";
/** Satu pertemuan = 10 kanji, jadi satu modul 50 kanji = 5 pertemuan. */
export const MEETING_SIZE = 10;

export type Loaded<T> = { data: T | null; error: boolean } | null;

function useTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(KANJI_CHANGED_EVENT, on);
    return () => window.removeEventListener(KANJI_CHANGED_EVENT, on);
  }, []);
  return tick;
}

export function useApi<T>(path: string | null, schema: z.ZodType<T>): Loaded<T> {
  const tick = useTick();
  const [state, setState] = useState<{ path: string; value: Loaded<T> } | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    api(path, schema)
      .then((data) => alive && setState({ path, value: { data, error: false } }))
      .catch(() => alive && setState({ path, value: { data: null, error: true } }));
    return () => {
      alive = false;
    };
  }, [path, schema, tick]);
  return state && state.path === path ? state.value : null;
}

export const useKanjiModules = (): Loaded<KanjiModuleList> => useApi("/kanji-library/modules", moduleListSchema);
export const useKanjiModule = (n: number | null): Loaded<KanjiModuleDetail> =>
  useApi(n ? `/kanji-library/modules/${n}` : null, moduleDetailSchema);
export const useKanjiList = (query: string | null) => useApi(query === null ? null : `/kanji-library/kanji?${query}`, kanjiCardListSchema);
export const useKanjiOverview = (): Loaded<KanjiOverview> => useApi("/kanji-library/overview", kanjiOverviewSchema);

export function readKanjiLevel(allowAll = true): DokkaiLevel | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = new URLSearchParams(window.location.search).get("level");
  try {
    raw ??= window.localStorage.getItem(KANJI_LEVEL_KEY);
  } catch {
    /* localStorage diblokir */
  }
  if (raw === null) return null;
  const n = Number(raw);
  if (n >= 1 && n <= 5) return n as DokkaiLevel;
  if (allowAll && raw === "0") return 0 as DokkaiLevel;
  return null;
}

export function saveKanjiLevel(l: DokkaiLevel | number) {
  try {
    window.localStorage.setItem(KANJI_LEVEL_KEY, String(l));
  } catch {
    /* localStorage diblokir */
  }
}

export function readLastModule(): number | null {
  try {
    const n = Number(window.localStorage.getItem(KANJI_MODULE_KEY));
    return n >= 1 ? n : null;
  } catch {
    return null;
  }
}

export function saveLastModule(n: number) {
  try {
    window.localStorage.setItem(KANJI_MODULE_KEY, String(n));
  } catch {
    /* localStorage diblokir */
  }
}

/** Modul pertama yang memuat level tertentu (modul diurutkan N5 -> N1). */
export function firstModuleOfLevel(list: KanjiModuleList | null | undefined, level: number): number | null {
  return list?.modules.find((m) => m.levels.includes(level))?.number ?? null;
}
