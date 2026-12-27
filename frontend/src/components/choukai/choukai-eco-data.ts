"use client";

/**
 * Data ekosistem Choukai (聴解), dipakai Choukai Hub, Choukai Learning, dan Choukai Practice. Semua data nyata:
 * - Choukai Learning: paket listening yang SUDAH dipublish dari Content Studio / Question Bank
 *   (GET /choukai/catalog, GET /choukai/exams/{id}/learning, sesi Learning/Exam Mode di /choukai/attempts).
 * - Choukai Practice: soal 聴解 (kategori "listening") di katalog Learning Materials + mesin sesi yang sama dengan
 *   Dokkai dan Grammar (POST /learning-materials/session).
 * Tidak ada angka contoh dari mockup.
 */
import { useEffect, useState } from "react";
import { useGuest } from "@/components/class/guest-lessons";
import { api } from "@/lib/api";
import { catalogSchema, type CatalogItem } from "@/lib/choukai-schemas";

export const CHOUKAI_LEVEL_KEY = "manabi.choukai.level";
export const CHOUKAI_VIEW_KEY = "manabi.choukai.view";

/** 0 = Semua level. */
export type ChoukaiLevel = 0 | 1 | 2 | 3 | 4 | 5;

export function readChoukaiLevel(allowAll = true): ChoukaiLevel | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("level");
  let raw: string | null = fromUrl;
  try {
    raw ??= window.localStorage.getItem(CHOUKAI_LEVEL_KEY);
  } catch {
    /* localStorage diblokir */
  }
  if (raw === null) return null;
  const n = Number(raw);
  if (n >= 1 && n <= 5) return n as ChoukaiLevel;
  if (allowAll && raw === "0") return 0;
  return null;
}

export function saveChoukaiLevel(l: ChoukaiLevel) {
  try {
    window.localStorage.setItem(CHOUKAI_LEVEL_KEY, String(l));
  } catch {
    /* localStorage diblokir */
  }
}

/** Preferensi tampilan kelas Choukai Learning: transkrip, furigana, terjemahan (tersimpan per perangkat). */
export type ChoukaiView = { transcript: boolean; furigana: boolean; translate: boolean };
export const DEFAULT_VIEW: ChoukaiView = { transcript: true, furigana: true, translate: false };

export function readChoukaiView(): ChoukaiView {
  try {
    const raw = window.localStorage.getItem(CHOUKAI_VIEW_KEY);
    if (raw) return { ...DEFAULT_VIEW, ...JSON.parse(raw) };
  } catch {
    /* abaikan */
  }
  return DEFAULT_VIEW;
}

export function saveChoukaiView(v: ChoukaiView) {
  try {
    window.localStorage.setItem(CHOUKAI_VIEW_KEY, JSON.stringify(v));
  } catch {
    /* abaikan */
  }
}

type CatalogState = { items: CatalogItem[]; levels: Record<string, number>; error: boolean };

/** Paket listening Choukai Learning yang sudah dipublish (semua level). null = sedang memuat. */
export function useChoukaiCatalog() {
  const { guest } = useGuest();
  const [state, setState] = useState<CatalogState | null>(null);
  useEffect(() => {
    if (guest) return;
    let alive = true;
    api("/choukai/catalog", catalogSchema)
      .then((c) => alive && setState({ items: c.items, levels: c.levels, error: false }))
      .catch(() => alive && setState({ items: [], levels: {}, error: true }));
    return () => {
      alive = false;
    };
  }, [guest]);
  return state;
}

/** Paket yang pernah dibuka learner (Learning/Exam Mode berjalan atau ujian selesai): dasar "Riwayat". */
export const isStarted = (m: CatalogItem) => m.exam_attempts > 0 || m.exam_in_progress || m.learning_in_progress;

/** Durasi paket dalam menit (dibulatkan ke atas, minimal 1). */
export const minutesOf = (s: number | null) => (s ? Math.max(1, Math.round(s / 60)) : null);

/** Kelompok durasi untuk filter Choukai Learning. */
export type DurationBand = "" | "short" | "medium" | "long";
export function inBand(s: number | null, band: DurationBand) {
  if (!band) return true;
  const m = s ? s / 60 : null;
  if (m == null) return false;
  if (band === "short") return m <= 10;
  if (band === "medium") return m > 10 && m <= 30;
  return m > 30;
}

export const choukaiLearnClass = (id: string, q?: string | null) =>
  `/practice/choukai/learning/class?material=${encodeURIComponent(id)}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
