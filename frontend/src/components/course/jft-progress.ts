"use client";

/**
 * Progres kelas JFT di perangkat ini, per akun (localStorage), sama seperti Introduce to Japanese.
 * done = pertemuan yang ditandai selesai, activity = pertemuan yang terakhir dibuka (maks 8).
 */
import { useCallback, useEffect, useState } from "react";
import type { JftCategory } from "@/lib/jft-curriculum";

export type JftActivity = { cat: JftCategory; lesson: string; at: number };
export type JftProgress = { done: string[]; activity: JftActivity[] };
const EMPTY: JftProgress = { done: [], activity: [] };

export function useJftProgress(userId: string | undefined) {
  const key = `manabi.jft.progress.${userId ?? "guest"}`;
  const [state, setState] = useState<{ key: string; p: JftProgress; ready: boolean }>({ key, p: EMPTY, ready: false });
  useEffect(() => {
    let p = EMPTY;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const v = JSON.parse(raw) as Partial<JftProgress>;
        p = { done: Array.isArray(v.done) ? v.done : [], activity: Array.isArray(v.activity) ? v.activity : [] };
      }
    } catch {
      /* data rusak atau storage diblokir: mulai kosong */
    }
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
    (id: string) => update((p) => ({ ...p, done: p.done.includes(id) ? p.done.filter((x) => x !== id) : [...p.done, id] })),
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
  return { p, ready: state.key === key && state.ready, toggleDone, visit };
}
