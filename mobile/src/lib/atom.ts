/** Nilai kecil yang tersimpan di ponsel dan bisa dibaca semua layar. */
import { useSyncExternalStore } from "react";
import { drop, read, write } from "./store";

export type Atom<T> = { get: () => T; set: (next: T | ((cur: T) => T)) => void; subscribe: (f: () => void) => () => void };

/** Data milik siswa, dihapus saat keluar supaya tidak terbaca akun lain di ponsel yang sama. */
const own = new Map<string, () => void>();
export function wipeOwn() {
  for (const [key, reload] of own) {
    drop(key);
    reload();
  }
}

export function atom<T>(key: string, start: T, mine = false): Atom<T> {
  const load = (): T => {
    const raw = read(key);
    if (raw === null) return start;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return start; // berkas rusak: mulai dari awal, jangan membuat aplikasi mati
    }
  };
  let value = load();
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((f) => f());
  const reload = () => {
    value = load();
    tell();
  };
  if (mine) own.set(key, reload);
  return {
    get: () => value,
    set(next) {
      value = typeof next === "function" ? (next as (cur: T) => T)(value) : next;
      write(key, JSON.stringify(value));
      tell();
    },
    subscribe(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
  };
}
export const useAtom = <T,>(a: Atom<T>): T => useSyncExternalStore(a.subscribe, a.get, a.get);
