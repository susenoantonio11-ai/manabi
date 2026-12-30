/**
 * Apakah ada suara pelajaran yang sedang berbunyi di halaman ini: suara Sensei, video dan papan Pembahasan, atau klip mendengar.
 * Dipakai sapaan Sensei supaya tidak menyela (docs/199). Pemutar baru untuk kelas wajib memanggil useSounding().
 */
import { useEffect, useSyncExternalStore } from "react";

const active = new Set<object>();
const watchers = new Set<() => void>();

export function setSounding(who: object, on: boolean) {
  if (active.has(who) === on) return;
  if (on) active.add(who);
  else active.delete(who);
  for (const tell of watchers) tell();
}

/** Tandai pemutar ini berbunyi selama on. */
export function useSounding(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const who = {};
    setSounding(who, true);
    return () => setSounding(who, false);
  }, [on]);
}

const watch = (tell: () => void) => {
  watchers.add(tell);
  return () => void watchers.delete(tell);
};
export const useAnySound = () => useSyncExternalStore(watch, () => active.size > 0, () => false);
