"use client";

/**
 * Data ekosistem Grammar (文法), dipakai halaman Grammar Master Class dan kelasnya. Semua data nyata:
 * - Pola: Grammar Library (GET /grammar?level=N, GET /grammar/facets, GET /grammar/{id}), status belajar per learner
 *   (PUT /grammar/{id}/state).
 * - Latihan: katalog Learning Materials kategori "grammar" + sesi Learning Materials (sama seperti Dokkai).
 * Tidak ada angka contoh dari mockup.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { N4_WEEKS } from "@/components/about/curriculum-data";
import { api } from "@/lib/api";
import {
  facetsSchema,
  GRAMMAR_CHANGED_EVENT,
  grammarDetailSchema,
  grammarItemSchema,
  type GrammarDetail,
  type GrammarFacets,
  type GrammarItem,
} from "@/lib/grammar-schemas";

export const GRAMMAR_LEVEL_KEY = "manabi.grammar.level";
export const FURIGANA_KEY = "manabi.grammar.furigana";

/** 0 = Semua level. */
export type GrammarLevel = 0 | 1 | 2 | 3 | 4 | 5;

export function readGrammarLevel(allowAll = true): GrammarLevel | null {
  if (typeof window === "undefined") return null;
  const fromUrl = new URLSearchParams(window.location.search).get("level");
  let raw: string | null = fromUrl;
  try {
    raw ??= window.localStorage.getItem(GRAMMAR_LEVEL_KEY);
  } catch {
    /* localStorage diblokir */
  }
  if (raw === null) return null;
  const n = Number(raw);
  if (n >= 1 && n <= 5) return n as GrammarLevel;
  if (allowAll && raw === "0") return 0;
  return null;
}

export function saveGrammarLevel(l: GrammarLevel) {
  try {
    window.localStorage.setItem(GRAMMAR_LEVEL_KEY, String(l));
  } catch {
    /* localStorage diblokir */
  }
}

/** Dengarkan perubahan Grammar Library (status/favorit) dari halaman lain di tab yang sama. */
function useGrammarTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(GRAMMAR_CHANGED_EVENT, on);
    return () => window.removeEventListener(GRAMMAR_CHANGED_EVENT, on);
  }, []);
  return tick;
}

export function emitGrammarChanged() {
  window.dispatchEvent(new Event(GRAMMAR_CHANGED_EVENT));
}

/** Ringkasan per level (jumlah pola, dikuasai, progres) milik learner. null = memuat. */
export function useGrammarFacets() {
  const tick = useGrammarTick();
  const [state, setState] = useState<{ data: GrammarFacets | null; error: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    api("/grammar/facets", facetsSchema)
      .then((data) => alive && setState({ data, error: false }))
      .catch(() => alive && setState({ data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [tick]);
  return state;
}

/**
 * Pola grammar untuk satu level (urutan bawaan Library: level lalu kode), atau query lain (mis. sort=studied).
 * null = memuat.
 */
export function useGrammarPoints(query: string | null) {
  const tick = useGrammarTick();
  const [state, setState] = useState<{ key: string; items: GrammarItem[]; error: boolean } | null>(null);
  useEffect(() => {
    if (query === null) return;
    let alive = true;
    api(`/grammar?${query}`, z.array(grammarItemSchema))
      .then((items) => alive && setState({ key: query, items, error: false }))
      .catch(() => alive && setState({ key: query, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [query, tick]);
  if (!state || state.key !== query) return null;
  return state;
}

/** Detail satu pola (penjelasan, rumus, contoh, pola mirip). null = memuat. */
export function useGrammarDetail(id: string | null) {
  const [state, setState] = useState<{ id: string; data: GrammarDetail | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    api(`/grammar/${id}`, grammarDetailSchema)
      .then((data) => alive && setState({ id, data, error: false }))
      .catch(() => alive && setState({ id, data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [id]);
  const current = state && state.id === id ? state : null;
  return {
    detail: current,
    /** Ganti data lokal setelah status/favorit disimpan (tanpa memuat ulang). */
    patch: (d: GrammarDetail) => setState({ id: d.id, data: d, error: false }),
  };
}

/** "Sudah dipahami" = status familiar atau mastered di Grammar Library. */
export function isUnderstood(g: Pick<GrammarItem, "state">) {
  return g.state.status === "familiar" || g.state.status === "mastered";
}

/** "Perlu diulang" = pernah dibuka tetapi belum dipahami, dan belum dipelajari lagi hari ini. */
export function isDue(g: Pick<GrammarItem, "state">) {
  const { status, last_studied_at: at } = g.state;
  return status === "learning" && (!at || new Date(at).toDateString() !== new Date().toDateString());
}

/**
 * Modul Grammar Learning = kategori pola di Library (urutan kemunculan pertama). Pola tanpa kategori masuk grup
 * terakhir. Tidak ada modul buatan: kalau Library tidak punya kategori, semua pola satu grup.
 */
export function groupByCategory(items: GrammarItem[]) {
  const map = new Map<string, GrammarItem[]>();
  for (const g of items) {
    const key = g.category?.trim() || "";
    const list = map.get(key);
    if (list) list.push(g);
    else map.set(key, [g]);
  }
  const named = [...map.entries()].filter(([k]) => k);
  const other = map.get("");
  const groups = named.map(([name, list], i) => ({ index: i + 1, name, items: list }));
  if (other) groups.push({ index: groups.length + 1, name: "", items: other });
  return groups;
}

/** Modul menurut minggu di buku 文法 N4 (docs/144), urut nomor polanya. Pola level ini yang tidak ada di buku tetap tampil di bawahnya. */
export function groupByBook(items: GrammarItem[], plan: Map<string, { n: number; week: number }>) {
  const inBook = items.filter((g) => plan.has(g.id)).sort((a, b) => plan.get(a.id)!.n - plan.get(b.id)!.n);
  const weeks = N4_WEEKS.map((w) => ({ week: w.n, name: w.t, items: inBook.filter((g) => plan.get(g.id)!.week === w.n) })).filter((w) => w.items.length);
  return [...weeks, ...groupByCategory(items.filter((g) => !plan.has(g.id)))].map((g, i) => ({ ...g, index: i + 1 }));
}
