"use client";

/**
 * Ruang putih (docs/223): di tab Materi, Latihan, dan Catatan alat ruang kelas berada di satu baris tombol di bawah layar.
 * ClassRoom mendaftarkan tempatnya di sini, papan mengisinya dengan langkah (kiri) dan tombol lanjutnya (baris bawah).
 */
import { useSyncExternalStore } from "react";

export type DockSlots = { left: HTMLElement | null; own: HTMLElement };
let slots: DockSlots | null = null;
const seen = new Set<() => void>();
const watch = (cb: () => void) => {
  seen.add(cb);
  return () => void seen.delete(cb);
};
export function setDock(next: DockSlots | null) {
  slots = next;
  seen.forEach((cb) => cb());
}
export const useDock = () => useSyncExternalStore(watch, () => slots, () => null);
