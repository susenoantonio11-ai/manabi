"use client";

/**
 * Progres Introduce to Japanese di perangkat ini per akun (localStorage), belum di server.
 * letters = catatan tiap huruf dari latihan (docs/117): jawaban terakhir dan jadwal ulangnya. doneAt dan quiz mengisi Riwayat Belajar.
 */
import { useCallback, useEffect, useState } from "react";
import { ALL_LESSONS, currentIds, type IntroLesson } from "@/lib/intro-curriculum";
import { LESSONS } from "./intro-data";

export type Quiz = { score: number; total: number; at: number };
/** right = jawaban terakhir benar. step = tangga jadwal ulang, due = waktu diulang lagi. */
export type Letter = { right: boolean; step: number; due: number };
export type Progress = { done: string[]; review: string[]; bookmark: string[]; doneAt: Record<string, number>; quiz: Record<string, Quiz>; letters: Record<string, Letter> };
export type ProgressList = "done" | "review" | "bookmark";
const EMPTY: Progress = { done: [], review: [], bookmark: [], doneAt: {}, quiz: {}, letters: {} };

const DAY = 86_400_000;
/** Progres dari susunan lama (docs/141): pertemuan yang dipecah menjadi beberapa pertemuan diteruskan ke semua penggantinya. */
function upToDate(p: Progress): Progress {
  const list = (ids: string[]) => [...new Set(ids.flatMap(currentIds))];
  const map = <T,>(x: Record<string, T>) => Object.fromEntries(Object.entries(x).flatMap(([id, v]) => currentIds(id).map((n) => [n, v])));
  return { ...p, done: list(p.done), review: list(p.review), bookmark: list(p.bookmark), doneAt: map(p.doneAt), quiz: map(p.quiz) };
}

/** Hari sampai huruf diulang lagi. */
const LADDER = [0, 1, 3, 7, 14, 30];
/** Langkah naik untuk Lupa, Sulit, Ingat, Mudah. Lupa kembali ke awal, Sulit diulang besok. */
const CLIMB = [null, 0, 1, 2] as const;
export type Grade = 0 | 1 | 2 | 3;

function graded(old: Letter | undefined, grade: Grade): Letter {
  const climb = CLIMB[grade];
  if (climb === null) return { right: false, step: 0, due: Date.now() };
  const step = climb === 0 ? 1 : Math.min(LADDER.length - 1, (old?.right ? old.step : 0) + climb);
  return { right: true, step, due: Date.now() + LADDER[step] * DAY };
}

export function useIntroProgress(userId: string | undefined) {
  const key = `manabi.intro.progress.${userId ?? "guest"}`;
  const [state, setState] = useState<{ key: string; p: Progress; ready: boolean; now: number }>({ key, p: EMPTY, ready: false, now: 0 });
  useEffect(() => {
    let p = EMPTY;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) p = upToDate({ ...EMPTY, ...(JSON.parse(raw) as Partial<Progress>) });
    } catch {
      /* data rusak atau storage diblokir: mulai kosong */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan progres dari localStorage setelah hydration
    setState({ key, p, ready: true, now: Date.now() });
  }, [key]);
  const p = state.key === key ? state.p : EMPTY;
  const update = useCallback(
    (fn: (p: Progress) => Progress) => {
      setState((s) => {
        const next = fn(s.key === key ? s.p : EMPTY);
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* abaikan */
        }
        return { key, p: next, ready: true, now: Date.now() };
      });
    },
    [key],
  );
  const toggle = useCallback(
    (field: ProgressList, id: string) =>
      update((cur) => {
        const on = !cur[field].includes(id);
        const next = { ...cur, [field]: on ? [...cur[field], id] : cur[field].filter((x) => x !== id) };
        if (field === "done") {
          next.doneAt = { ...cur.doneAt };
          if (on) next.doneAt[id] = Date.now();
          else delete next.doneAt[id];
        }
        return next;
      }),
    [update],
  );
  const saveQuiz = useCallback(
    (id: string, score: number, total: number) => update((cur) => ({ ...cur, quiz: { ...cur.quiz, [id]: { score, total, at: Date.now() } } })),
    [update],
  );
  /** Nilai kartu huruf. */
  const grade = useCallback((kana: string, g: Grade) => update((cur) => ({ ...cur, letters: { ...cur.letters, [kana]: graded(cur.letters[kana], g) } })), [update]);
  /** Jawaban latihan: benar = Ingat, salah = Lupa. */
  const answer = useCallback((kana: string, right: boolean) => grade(kana, right ? 2 : 0), [grade]);
  return { p, ready: state.ready && state.key === key, now: state.now, toggle, saveQuiz, grade, answer };
}

export const nextLesson = (p: Progress) => LESSONS.find((l) => !p.done.includes(l.id)) ?? null;
/** Pelajaran sesudah yang terakhir selesai, jadi siswa lama tidak dikembalikan ke halaman hari yang baru ada. Lalu yang masih terlewat. */
export function resumeAt(p: Progress, days: boolean): IntroLesson | null {
  const left = (l: IntroLesson) => !p.done.includes(l.id) && (days || l.kind === "letters");
  return ALL_LESSONS.slice(ALL_LESSONS.findLastIndex((l) => p.done.includes(l.id)) + 1).find(left) ?? ALL_LESSONS.find(left) ?? null;
}
export const hasProgress = (p: Progress) => p.done.length > 0 || Object.keys(p.letters).length > 0;
export const missedLetters = (p: Progress) => Object.keys(p.letters).filter((c) => !p.letters[c].right);
/** Huruf yang waktunya diulang, yang paling lama menunggu di depan. */
export const dueLetters = (p: Progress, now: number) => Object.entries(p.letters).filter(([, x]) => x.due <= now).sort((a, b) => a[1].due - b[1].due).map(([c]) => c);

/** Hafal = jawaban terakhir benar, atau pertemuannya ditandai selesai dan belum pernah salah. */
export function letterStatus(p: Progress): (kana: string) => "known" | "review" | "new" {
  const learned = new Set(LESSONS.filter((l) => p.done.includes(l.id)).flatMap((l) => l.rows.flat().map((x) => x.kana)));
  return (kana) => {
    const x = p.letters[kana];
    return x ? (x.right ? "known" : "review") : learned.has(kana) ? "known" : "new";
  };
}
