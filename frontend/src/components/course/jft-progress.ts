"use client";

/**
 * Progres kelas JFT di perangkat ini, per akun (localStorage), sama seperti Introduce to Japanese.
 * done = pertemuan yang ditandai selesai, activity = pertemuan yang terakhir dibuka (maks 8).
 */
import { useCallback, useEffect, useState } from "react";
import type { JftCategory } from "@/lib/jft-curriculum";

export type JftActivity = { cat: JftCategory; lesson: string; at: number };
export type JftQuiz = { score: number; total: number; at: number };
/** doneAt dan quiz (nilai latihan terakhir per pertemuan) mengisi Riwayat Belajar di dashboard kelas. */
export type JftProgress = { done: string[]; activity: JftActivity[]; doneAt: Record<string, number>; quiz: Record<string, JftQuiz> };
const EMPTY: JftProgress = { done: [], activity: [], doneAt: {}, quiz: {} };

export const jftProgressKey = (userId: string | undefined, scope: "jft" | "lesson" | "kaiwa" = "jft") => `manabi.${scope}.progress.${userId ?? "guest"}`;
export function readJftProgress(key: string): JftProgress {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) ?? "{}") as Partial<JftProgress>;
    return { done: Array.isArray(v.done) ? v.done : [], activity: Array.isArray(v.activity) ? v.activity : [], doneAt: v.doneAt ?? {}, quiz: v.quiz ?? {} };
  } catch {
    return EMPTY; // data rusak atau storage diblokir: mulai kosong
  }
}

/** scope: "lesson" = kelas materi tulisan guru (docs/81), progresnya terpisah dari kelas JFT. "kaiwa" = kelas buku 会話 (docs/248). */
export function useJftProgress(userId: string | undefined, scope: "jft" | "lesson" | "kaiwa" = "jft") {
  const key = jftProgressKey(userId, scope);
  const [state, setState] = useState<{ key: string; p: JftProgress; ready: boolean }>({ key, p: EMPTY, ready: false });
  useEffect(() => {
    const p = readJftProgress(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan progres dari localStorage setelah hydration
    setState({ key, p, ready: true });
  }, [key]);

  const update = useCallback(
    (fn: (p: JftProgress) => JftProgress) =>
      setState((s) => {
        const next = fn(s.key === key ? s.p : EMPTY);
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* abaikan */
        }
        return { key, p: next, ready: true };
      }),
    [key],
  );
  const toggleDone = useCallback(
    (id: string) =>
      update((p) => {
        const on = !p.done.includes(id);
        const doneAt = { ...p.doneAt };
        if (on) doneAt[id] = Date.now();
        else delete doneAt[id];
        return { ...p, done: on ? [...p.done, id] : p.done.filter((x) => x !== id), doneAt };
      }),
    [update],
  );
  const saveQuiz = useCallback(
    (id: string, score: number, total: number) => update((p) => ({ ...p, quiz: { ...p.quiz, [id]: { score, total, at: Date.now() } } })),
    [update],
  );
  const visit = useCallback(
    (cat: JftCategory, lesson: string) =>
      update((p) => {
        if (p.activity[0]?.lesson === lesson) return p;
        return { ...p, activity: [{ cat, lesson, at: Date.now() }, ...p.activity.filter((a) => a.lesson !== lesson)].slice(0, 8) };
      }),
    [update],
  );
  const p = state.key === key ? state.p : EMPTY;
  return { p, ready: state.key === key && state.ready, toggleDone, visit, saveQuiz };
}
