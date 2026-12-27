/** Tinggi tombol utama di layar yang sedang terbuka, supaya ikon chat Sensei tidak pernah menutupinya. */
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

type Place = { bottom: number; /** Pelajaran yang sedang dibuka, untuk pertanyaan cepat di chat. */ about?: string; hidden?: boolean };
const BASE: Place = { bottom: 12 };
/** Yang sedang terbuka, yang terakhir menang. Layar yang ditutup ikut mencabut tempatnya, jadi tidak tertinggal di layar berikutnya. */
const open: { place: Place }[] = [];
let place = BASE;
const listeners = new Set<() => void>();
const tell = () => {
  place = open.at(-1)?.place ?? BASE;
  listeners.forEach((f) => f());
};
export function useLift(bottom: number, about?: string, hidden?: boolean) {
  const me = useRef<{ place: Place }>({ place: { bottom, about, hidden } }).current;
  useEffect(() => {
    me.place = { bottom, about, hidden };
    tell();
  }, [me, bottom, about, hidden]);
  useFocusEffect(
    useCallback(() => {
      open.push(me);
      tell();
      return () => {
        open.splice(open.indexOf(me), 1);
        tell();
      };
    }, [me]),
  );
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
