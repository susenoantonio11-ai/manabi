"use client";

/**
 * Data belajar Reading Master Class (docs/115). Bacaan dan soalnya di reading-lessons.ts. Langkah papan yang selesai, level
 * terakhir, dan kecepatan membaca tersimpan di perangkat per akun, sama dengan papan Kanji dan Kosakata.
 */
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { LEVEL_KEY } from "./dokkai-data";
import { LESSONS, type ReadingLesson } from "./reading-lessons";

export const STEP_IDS = ["read", "words", "point", "order", "gist"] as const;
export type StepId = (typeof STEP_IDS)[number];
export type Done = Record<string, StepId[] | undefined>;

export const pad = (n: number) => String(n).padStart(2, "0");
export const stepsDone = (done: Done, id: string) => STEP_IDS.filter((s) => done[id]?.includes(s)).length;
export const isCleared = (done: Done, id: string) => stepsDone(done, id) === STEP_IDS.length;

export function readLevel(): number | null {
  try {
    const n = Number(window.localStorage.getItem(LEVEL_KEY));
    return n >= 1 && n <= 5 ? n : null;
  } catch {
    return null;
  }
}

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** Langkah papan bacaan yang sudah selesai milik akun ini, dibaca dari perangkat. */
export const readBoardSteps = (userId: string) => readJson<Done>(`manabi.reading.board.${userId}`) ?? {};

/** Bacaan berikutnya: bacaan yang belum selesai mulai dari level terakhir, lalu level lain dari N5. null = masih dibaca dari perangkat. */
export function useNextReading() {
  const { user, status } = useAuth();
  const [state, setState] = useState<{ next: ReadingLesson | null; started: boolean; level: number | null } | null>(null);
  const uid = user?.id ?? "guest";
  useEffect(() => {
    if (status === "loading") return;
    const done = readBoardSteps(uid);
    const level = readLevel();
    const open = LESSONS.filter((l) => !isCleared(done, l.id));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setState({ next: open.find((l) => l.level === level) ?? open[0] ?? null, started: LESSONS.some((l) => stepsDone(done, l.id) > 0), level });
  }, [uid, status]);
  return state;
}

/** Kecepatan membaca, huruf per menit. */
export type Speed = { last: number; best: number };

export function useSpeed(): [Speed | null, (perMinute: number) => void] {
  const { user } = useAuth();
  const key = `manabi.reading.speed.${user?.id ?? "guest"}`;
  const [speed, setSpeed] = useState<Speed | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setSpeed(readJson<Speed>(key));
  }, [key]);
  const save = (n: number) => {
    const next = { last: n, best: Math.max(n, speed?.best ?? 0) };
    setSpeed(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* localStorage diblokir: hasilnya hanya tampil sekali */
    }
  };
  return [speed, save];
}
