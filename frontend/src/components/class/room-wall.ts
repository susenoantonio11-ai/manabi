"use client";

/**
 * Dinding layar ruang terang (docs/221): selama video Sensei seluruh badan terbuka di komputer, tab, waktu, nama kelas,
 * dan alat ruang kelas berpindah ke dalam dinding layar. Pemutar mendaftarkan tempatnya di sini, ClassRoom mengisinya.
 */
import { useSyncExternalStore } from "react";

export type WallSlots = { tabs: HTMLElement; end: HTMLElement; map: HTMLElement; tools: HTMLElement };
let slots: WallSlots | null = null;
const seen = new Set<() => void>();
const watch = (cb: () => void) => {
  seen.add(cb);
  return () => void seen.delete(cb);
};
export function setWall(next: WallSlots | null) {
  slots = next;
  seen.forEach((cb) => cb());
}
export const useWall = () => useSyncExternalStore(watch, () => slots, () => null);

/** Nama bagian video, hanya bahasa Jepang seperti baris langkah. */
export const PART_NAME: Record<string, string> = { opening: "あいさつ", intro: "めあて", pattern: "形", example: "例文", compare: "くらべる", points: "ポイント", question: "練習", arrange: "練習", answer: "答え", summary: "まとめ", closing: "おわり" };
