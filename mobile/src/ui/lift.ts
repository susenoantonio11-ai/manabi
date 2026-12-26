/** Tinggi tombol utama di layar yang sedang terbuka, supaya ikon chat Sensei tidak pernah menutupinya. */
import { useFocusEffect } from "expo-router";
import { useCallback, useSyncExternalStore } from "react";

type Place = { bottom: number; /** Pelajaran yang sedang dibuka, untuk pertanyaan cepat di chat. */ about?: string; hidden?: boolean };
let place: Place = { bottom: 12 };
const listeners = new Set<() => void>();
const set = (p: Place) => {
  place = p;
  listeners.forEach((f) => f());
};
export function useLift(bottom: number, about?: string, hidden?: boolean) {
  useFocusEffect(useCallback(() => set({ bottom, about, hidden }), [bottom, about, hidden]));
}
export const usePlace = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => place,
    () => place,
  );
