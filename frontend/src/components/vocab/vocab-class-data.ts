"use client";

/**
 * Data Vocabulary Master Class (/vocabulary dan kelasnya, /vocabulary/learn, docs/114). Semua dari API kosakata yang sudah ada:
 * GET /vocab/sets (set 100 kata per level), /vocab/sets/{id}/words, /vocab/words/{id}, /vocab/study, /vocab/overview.
 * Tidak ada angka contoh: selama data belum datang, halaman menampilkan kerangka kosong.
 */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { COLLECT_SAVED_EVENT } from "@/lib/collect-schemas";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { kanjiFullSchema, type KanjiFull } from "@/lib/kanji-library-schemas";
import {
  detailSchema,
  emitVocabChanged,
  gradeSchema,
  overviewSchema,
  setListSchema,
  studySchema,
  VOCAB_CHANGED_EVENT,
  vocabPackSchema,
  wordListSchema,
  type VocabDetail,
  type VocabWord,
} from "@/lib/vocab-schemas";

/** Satu pertemuan = 10 kata, jadi satu set 100 kata = 10 pertemuan. */
export const MEETING_SIZE = 10;
export const LEVELS_ASC = [5, 4, 3, 2, 1] as const;
export const pad = (n: number) => String(n).padStart(2, "0");

type Loaded<T> = { data: T | null; error: boolean } | null;

/** Data lama tetap tampil selama dimuat ulang, supaya halaman tidak berkedip setiap kali satu kata dinilai. */
function useApi<T>(path: string | null, schema: z.ZodType<T>): Loaded<T> {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ path: string; value: Loaded<T> } | null>(null);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(VOCAB_CHANGED_EVENT, on);
    window.addEventListener(COLLECT_SAVED_EVENT, on);
    return () => {
      window.removeEventListener(VOCAB_CHANGED_EVENT, on);
      window.removeEventListener(COLLECT_SAVED_EVENT, on);
    };
  }, []);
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

const packsSchema = z.array(vocabPackSchema);
/** Paket Materi siswa (docs/168). Hanya dimuat saat pilihannya dibuka. */
export const useVocabPacks = (on: boolean) => useApi(on ? "/vocab/packs" : null, packsSchema);
export const useVocabSets = (level: number | null) => useApi(level ? `/vocab/sets?level=${level}` : null, setListSchema);
export const useSetWords = (setId: string | null) => useApi(setId ? `/vocab/sets/${setId}/words` : null, wordListSchema);
export const useVocabOverview = () => useApi("/vocab/overview", overviewSchema);
export const useDueWords = (limit: number) => useApi(`/vocab/study?mode=due&limit=${limit}`, studySchema);
export const useFoundWords = (q: string) => useApi(q ? `/vocab/words?q=${encodeURIComponent(q)}&limit=24` : null, wordListSchema);
export const useWordDetail = (id: string | null) => useApi<VocabDetail>(id ? `/vocab/words/${id}` : null, detailSchema);

const HAN = /[㐀-鿿々]/;
export const kanjiOf = (term: string) => [...new Set([...term].filter((c) => HAN.test(c) && c !== "々"))];

/** Kanji penyusun sebuah kata, dari Kanji Library. undefined = dimuat, kanji yang tidak ada di sana dilewati. */
export function useWordKanji(term: string | null): KanjiFull[] | undefined {
  const [state, setState] = useState<{ term: string; items: KanjiFull[] } | null>(null);
  useEffect(() => {
    if (!term) return;
    let alive = true;
    Promise.all(kanjiOf(term).map((c) => api(`/kanji-library/kanji/${encodeURIComponent(c)}`, kanjiFullSchema).catch(() => null))).then(
      (items) => alive && setState({ term, items: items.filter((x) => x !== null) }),
    );
    return () => {
      alive = false;
    };
  }, [term]);
  return state && state.term === term ? state.items : undefined;
}

export const isMastered = (w: Pick<VocabWord, "status">) => w.status === "mastered";
export const isStarted = (w: Pick<VocabWord, "status">) => !!w.status && w.status !== "new";
/** Jadwal ulangnya sudah tiba, atau belum pernah diulang. */
export const isReviewTime = (w: Pick<VocabWord, "srs">) => !w.srs?.due_at || new Date(w.srs.due_at).getTime() <= Date.now();

type Meanings = Pick<VocabWord, "meaning_id" | "meanings_en">;
/** Arti Indonesia bila ada, kalau belum ada arti Inggris dari kamus. */
export const meaningOf = (w: Meanings, locale: AuthLocale) => (locale === "id" && w.meaning_id) || w.meanings_en.slice(0, 2).join(", ") || w.meaning_id || "";
export const isAiMeaning = (w: Pick<VocabWord, "meaning_id" | "meaning_id_origin">, locale: AuthLocale) => locale === "id" && !!w.meaning_id && w.meaning_id_origin === "ai_generated";

/** Nilai satu kata masuk ke jadwal ulang (SM-2) yang sama dengan flashcard. */
export async function gradeWord(w: Pick<VocabWord, "vocabulary_id" | "card_id">, grade: "again" | "hard" | "good" | "easy") {
  const r = await api("/vocab/study/grade", gradeSchema, { method: "POST", body: { ...(w.card_id ? { card_id: w.card_id } : { vocabulary_id: w.vocabulary_id }), grade } });
  emitVocabChanged();
  return r;
}

/**
 * Hasil kuis: salah = kembali besok. Benar hanya dicatat bila memang sudah waktunya diulang, supaya mengerjakan kuis yang
 * sama berkali-kali dalam sehari tidak membuat jaraknya memanjang sendiri.
 */
export async function recordAnswer(w: VocabWord, right: boolean) {
  if (right && !isReviewTime(w)) return;
  await gradeWord(w, right ? "good" : "again");
}

const KEY = { level: "manabi.vocabulary.level", set: "manabi.vocabulary.set" } as const;
export function readSaved(what: keyof typeof KEY): string | null {
  try {
    return window.localStorage.getItem(KEY[what]);
  } catch {
    return null;
  }
}
export function save(what: keyof typeof KEY, value: string | number) {
  try {
    window.localStorage.setItem(KEY[what], String(value));
  } catch {
    /* localStorage diblokir */
  }
}
/** Level dan set terakhir. null sampai penyimpanan perangkat terbaca. */
export function useSaved() {
  const [saved, setSaved] = useState<{ level: number | null; set: string | null } | null>(null);
  useEffect(() => {
    const n = Number(readSaved("level"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setSaved({ level: n >= 1 && n <= 5 ? n : null, set: readSaved("set") });
  }, []);
  return saved;
}

/** Pelajaran berikutnya: level dan set terakhir bila belum tamat, kalau tidak set pertama yang belum tamat. */
export function useNextLesson() {
  const saved = useSaved();
  const overview = useVocabOverview();
  const stats = overview?.data?.levels;
  const open = (l: number) => !!stats?.some((s) => s.level === l && s.mastered < s.database_total);
  const level = !saved || !stats ? null : saved.level && open(saved.level) ? saved.level : (LEVELS_ASC.find(open) ?? null);
  const sets = useVocabSets(level);
  const list = sets?.data?.items;
  const unfinished = list?.filter((s) => s.mastered < s.word_count);
  const set = unfinished?.find((s) => s.id === saved?.set) ?? unfinished?.[0] ?? null;
  const words = useSetWords(set?.id ?? null);
  const items = words?.data?.items ?? null;
  // Kata yang belum dimulai dulu, sesudah itu kata yang masih dipelajari
  const todo = useMemo(() => (items ? [...items.filter((w) => !isStarted(w)), ...items.filter((w) => isStarted(w) && !isMastered(w))] : []), [items]);
  const failed = !!(overview?.error || sets?.error || words?.error);
  const empty = !!stats && !stats.some((s) => s.database_total);
  const finished = !!saved && !!stats && !empty && !level;
  return { overview: overview?.data ?? null, savedLevel: saved?.level ?? null, level, set, items, todo, failed, empty, finished };
}
export type NextLesson = ReturnType<typeof useNextLesson>;
