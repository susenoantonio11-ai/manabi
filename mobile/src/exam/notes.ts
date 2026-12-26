import { atom } from "@/lib/atom";
export type Size = "s" | "m" | "l";
export const PX: Record<Size, number> = { s: 18, m: 21, l: 25 };
export const sizeAtom = atom<Size>("exam-size", "m");
export const kanaAtom = atom<boolean>("exam-kana", false);
/** Catatan per sesi, soal mendengar yang sudah diputar, dan soal kuis yang sudah diperbaiki. Hanya tersimpan di ponsel ini. */
export const notesAtom = atom<Record<string, string>>("exam-notes", {}, true);
export const heardAtom = atom<Record<string, string[]>>("exam-heard", {}, true);
export const fixedAtom = atom<Record<string, string[]>>("exam-fixed", {}, true);
/** 20 sesi terakhir saja yang disimpan. */
export const add = (a: typeof heardAtom, session: string, q: string) => a.set((all) => ((all[session] ?? []).includes(q) ? all : Object.fromEntries([...Object.entries(all).filter(([k]) => k !== session).slice(-19), [session, [...(all[session] ?? []), q]]])));
/** Ruang Belajar tanpa bantuan: alat terbuka setelah menjawab. */
export const atomAlone = atom<boolean>("study-alone", false);
export const redAtom = atom<boolean>("study-red", false);
