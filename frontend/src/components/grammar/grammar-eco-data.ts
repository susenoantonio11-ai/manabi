"use client";

/**
 * Data ekosistem Grammar (文法), dipakai halaman Grammar Master Class dan kelasnya. Semua data nyata:
 * - Pola: Grammar Library (GET /grammar?level=N, GET /grammar/facets, GET /grammar/{id}), status belajar per learner
 *   (PUT /grammar/{id}/state).
 * - Latihan: katalog Learning Materials kategori "grammar" + sesi Learning Materials (sama seperti Dokkai).
 * Tidak ada angka contoh dari mockup.
 */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { useCurriculumInfo, type CurriculumInfo } from "@/components/about/curriculum-api";
import { grammarBookOf } from "@/components/about/curriculum-data";
import {
  GRAMMAR_CHANGED_EVENT,
  grammarDetailSchema,
  grammarItemSchema,
  type GrammarDetail,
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

export type ClassBook = Pick<CurriculumInfo, "patterns" | "with_video"> | null | undefined;
/** Pola di kelas satu level. Level yang punya buku 文法 hanya berisi pola bukunya dan pola yang sudah punya video (user 2026-12-27, docs/147).
 *  keep = pola yang sedang dibuka lewat tautan, supaya tautan lama tidak membuka pola lain. */
export function classItems(items: GrammarItem[], level: number, book: ClassBook, keep: string | null = null) {
  if (!grammarBookOf(level) || !book?.patterns.length) return items.filter((g) => g.jlpt_level === level);
  const inBook = new Set(book.patterns.map((p) => p.grammar_id));
  const stay = new Set([...book.with_video, keep]);
  return items.filter((g) => inBook.has(g.id) || (g.jlpt_level === level && stay.has(g.id)));
}

/** Pola kelas di semua level beserta susunannya, sama dengan roadmap (docs/147). null = memuat. */
export function useClassLevels() {
  const points = useGrammarPoints("");
  const { info: n4 } = useCurriculumInfo("bunpou-n4");
  const { info: n3 } = useCurriculumInfo("bunpou-n3");
  const { info: n2 } = useCurriculumInfo("bunpou-n2");
  const { info: n1 } = useCurriculumInfo("bunpou-n1");
  return useMemo(() => {
    if (!points || n4 === undefined || n3 === undefined || n2 === undefined || n1 === undefined) return null;
    const book = (level: number) => (level === 4 ? n4 : level === 3 ? n3 : level === 2 ? n2 : level === 1 ? n1 : null);
    const of = (level: number) => classItems(points.items, level, book(level));
    return { points, error: points.error, of, groups: (level: number) => classGroups(of(level), level, book(level)), items: [...new Set([5, 4, 3, 2, 1].flatMap(of))] };
  }, [points, n4, n3, n2, n1]);
}

/** Susunan roadmap kelas Grammar satu level. Dipakai kelas dan pemilih pola di Tambah Materi (docs/147), jadi keduanya selalu sama. */
export function classGroups(items: GrammarItem[], level: number, book: ClassBook) {
  const edition = grammarBookOf(level);
  return edition && book?.patterns.length ? groupByBook(items, new Map(book.patterns.map((p) => [p.grammar_id, p])), edition.weeks) : groupByCategory(items);
}

/** Modul menurut minggu di buku 文法 (docs/144), urut nomor polanya. Pola level ini yang tidak ada di buku tetap tampil di bawahnya. */
function groupByBook(items: GrammarItem[], plan: Map<string, { n: number; week: number }>, bookWeeks: { n: number; t: string }[]) {
  const inBook = items.filter((g) => plan.has(g.id)).sort((a, b) => plan.get(a.id)!.n - plan.get(b.id)!.n);
  const weeks = bookWeeks.map((w) => ({ week: w.n, name: w.t, items: inBook.filter((g) => plan.get(g.id)!.week === w.n) })).filter((w) => w.items.length);
  return [...weeks, ...groupByCategory(items.filter((g) => !plan.has(g.id)))].map((g, i) => ({ ...g, index: i + 1 }));
}
