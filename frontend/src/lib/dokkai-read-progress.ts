/**
 * Progres baca berita Dokkai (user 2026-12-21): "Reading History" di hub menampilkan bacaan yang belum selesai,
 * misalnya baru 3 dari 6 menit. Waktu baca dihitung hanya saat artikel terbuka dan tab browser terlihat, lalu
 * disimpan di perangkat (localStorage, per akun). Selesai = waktu baca mencapai estimasi menit artikel, atau learner
 * sudah sampai akhir teks (baris sumber terlihat) setelah membaca minimal separuh estimasi.
 */
import { useEffect, useSyncExternalStore } from "react";

export type ReadEntry = { seconds: number; reachedEnd: boolean; done: boolean; updatedAt: number };
type Store = Record<string, ReadEntry>;

const EVENT = "manabi-dokkai-read";
const keyFor = (uid: string | null | undefined) => `manabi.dokkai.read.${uid || "guest"}`;

function load(uid: string | null | undefined): Store {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(keyFor(uid)) || "{}") as Store;
  } catch {
    return {};
  }
}

function save(uid: string | null | undefined, store: Store) {
  try {
    window.localStorage.setItem(keyFor(uid), JSON.stringify(store));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* penyimpanan penuh atau diblokir: progres tidak dicatat */
  }
}

function update(uid: string | null | undefined, id: string, minutes: number, patch: (e: ReadEntry) => ReadEntry) {
  const store = load(uid);
  const cur = store[id] ?? { seconds: 0, reachedEnd: false, done: false, updatedAt: 0 };
  const next = patch(cur);
  const total = minutes * 60;
  next.done = next.done || next.seconds >= total || (next.reachedEnd && next.seconds >= total / 2);
  next.updatedAt = Date.now();
  store[id] = next;
  save(uid, store);
}

/** Catat waktu baca selama artikel terbuka (tick 5 detik, hanya saat tab terlihat). */
export function useTrackReading(uid: string | null | undefined, id: string | null, minutes: number) {
  useEffect(() => {
    if (!id) return;
    const STEP = 5;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      update(uid, id, minutes, (e) => ({ ...e, seconds: Math.min(e.seconds + STEP, minutes * 60) }));
    }, STEP * 1000);
    return () => window.clearInterval(timer);
  }, [uid, id, minutes]);
}

/** Tandai bahwa learner sudah sampai akhir teks. */
export function markReachedEnd(uid: string | null | undefined, id: string, minutes: number) {
  update(uid, id, minutes, (e) => (e.reachedEnd ? e : { ...e, reachedEnd: true }));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Semua progres baca akun ini (snapshot string agar stabil untuk useSyncExternalStore). */
export function useReadProgress(uid: string | null | undefined): Store {
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(keyFor(uid)) || "{}",
    () => "{}",
  );
  try {
    return JSON.parse(raw) as Store;
  } catch {
    return {};
  }
}
