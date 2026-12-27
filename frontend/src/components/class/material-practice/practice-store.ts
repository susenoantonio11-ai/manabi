"use client";

/**
 * Catatan latihan di perangkat siswa (docs/128): soal yang dibuat di perangkat sudah pernah dijawab atau terakhir salah, dan nilai
 * terakhir tiap materi. Nilai soal ujian tetap di server, dan yang paling baru dari keduanya tampil di roadmap.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useGuest } from "@/components/class/guest-lessons";
import { api } from "@/lib/api";
import { examsSchema, scoresSchema, type Exam, type ServerScope, type Source } from "./practice-model";

export type Score = { correct: number; total: number; at: string };
type Notes = { items: Record<string, 0 | 1>; scores: Record<string, Score> };
const EMPTY: Notes = { items: {}, scores: {} };
const MAX_NOTES = 10000;
const CHANGED = "manabi:practice";
const keyOf = (uid: string) => `manabi.practice.${uid}`;

const cache = new Map<string, { raw: string | null; notes: Notes }>();
function read(uid: string): Notes {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(keyOf(uid));
  } catch {
    return cache.get(uid)?.notes ?? EMPTY; // localStorage diblokir: catatannya hanya selama halaman ini terbuka
  }
  const seen = cache.get(uid);
  if (seen && (seen.raw === raw || raw === null)) return seen.notes;
  let notes = EMPTY;
  try {
    const saved = raw ? (JSON.parse(raw) as Partial<Notes>) : {};
    notes = { items: saved.items ?? {}, scores: saved.scores ?? {} };
  } catch {
    /* isinya rusak: mulai dari kosong */
  }
  cache.set(uid, { raw, notes });
  return notes;
}

function write(uid: string, change: (n: Notes) => Notes) {
  const next = change(read(uid));
  const items = Object.entries(next.items);
  const notes = items.length > MAX_NOTES ? { ...next, items: Object.fromEntries(items.slice(-MAX_NOTES)) } : next;
  const raw = JSON.stringify(notes);
  try {
    window.localStorage.setItem(keyOf(uid), raw);
  } catch {
    /* penuh atau diblokir */
  }
  cache.set(uid, { raw, notes });
  window.dispatchEvent(new Event(CHANGED));
}

const watch = (cb: () => void) => {
  window.addEventListener(CHANGED, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGED, cb);
    window.removeEventListener("storage", cb);
  };
};

/** Nilai di server berubah: roadmap memuat ulang. */
export const announceScore = () => window.dispatchEvent(new Event("manabi:practice-score"));

export function usePracticeNotes() {
  const uid = useAuth().user?.id ?? "guest";
  const notes = useSyncExternalStore(watch, () => read(uid), () => EMPTY);
  const matches = useCallback((id: string, source: Source) => source === "all" || (source === "new" ? !(id in notes.items) : notes.items[id] === 0), [notes]);
  const note = useCallback(
    (id: string, right: boolean) =>
      write(uid, ({ items, scores }) => {
        const next = { ...items };
        delete next[id]; // yang terbaru selalu paling akhir
        next[id] = right ? 1 : 0;
        return { items: next, scores };
      }),
    [uid],
  );
  const score = useCallback((material: string, correct: number, total: number) => write(uid, (n) => ({ ...n, scores: { ...n.scores, [material]: { correct, total, at: new Date().toISOString() } } })), [uid]);
  return { notes, matches, note, score };
}

/** Ujian menurut program siswa. undefined = masih dimuat, null = gagal dimuat. */
export function useMyExams(tries: number): Exam[] | null | undefined {
  const [exams, setExams] = useState<Exam[] | null>();
  useEffect(() => {
    let alive = true;
    api("/practice/material/exams", examsSchema)
      .then((x) => alive && setExams(x))
      .catch(() => alive && setExams((old) => old ?? null));
    return () => {
      alive = false;
    };
  }, [tries]);
  return exams;
}

/** Nilai latihan terakhir tiap materi, untuk angka di kanan roadmap. */
export function useMaterialScores(kind: ServerScope["kind"] | "intro") {
  const { notes } = usePracticeNotes();
  const { guest } = useGuest();
  const [server, setServer] = useState<Record<string, Score>>({});
  useEffect(() => {
    if (kind === "intro" || guest) return;
    let alive = true;
    const load = () =>
      api(`/practice/material/scores?kind=${kind}`, scoresSchema)
        .then((rows) => alive && setServer(Object.fromEntries(rows.map((r) => [r.material, r]))))
        .catch(() => undefined); // angkanya hanya tambahan, roadmap tetap tampil tanpa ini
    void load();
    window.addEventListener("manabi:practice-score", load);
    return () => {
      alive = false;
      window.removeEventListener("manabi:practice-score", load);
    };
  }, [kind, guest]);
  return useMemo(
    () => (material: string) => {
      const [a, b] = [server[material], notes.scores[material]];
      return !a || (b && Date.parse(b.at) > Date.parse(a.at)) ? (b ?? null) : a;
    },
    [server, notes],
  );
}
