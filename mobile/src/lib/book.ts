/** Isi buku kurikulum dari server (docs/142). Berhak cipta: hanya dibaca akun yang berhak, tidak pernah ikut di dalam aplikasi. */
import { ApiError, load, offline } from "./api";
import type { Clip } from "./clips";

type Pair = [string, string];
type Line = [who: string, ja: string, mean: string];
export type BookLetters = { title: string; day: number; from: [number, number, number]; letters: { k: string; how: string[]; note: string }[]; words: Pair[]; talk: Line[]; twins: string; tip: string };
export type BookDay = {
  n: number;
  title: string;
  phrases: Pair[];
  kanji: Line[];
  words: Pair[];
  patterns: [pattern: string, why: string, ja: string, mean: string][];
  talk: Line[];
  read?: { title: string; lines: string[]; ask: Pair; options: Pair[]; answer: number };
  heard?: Pair[];
  fill?: Pair[];
  goal: string;
};
type Cut = [start: number, seconds: number];
type Pack = { letters: Record<string, BookLetters>; days: BookDay[]; sound: Record<string, { j: Record<string, Cut>; i: Record<string, Cut> }> };
type Info = { version: string | null; blocked: string | null; lessons: boolean };
export type Book = { version: string; pack: Pack };

/** null = isi buku belum diunggah atau akun ini belum boleh membukanya. */
export async function openBook(): Promise<Book | null> {
  try {
    const info = await load<Info>("/site/curriculum");
    if (!info.version || info.blocked || !info.lessons) return null;
    return { version: info.version, pack: await load<Pack>(`/site/curriculum/${info.version}/class`) };
  } catch (e) {
    if (e instanceof ApiError && !offline(e)) return null;
    throw e;
  }
}
/** Suara satu ucapan di buku, misalnya bookClip(book, 16, "v3"). */
export function bookClip(b: Book | null, day: number, key: string): Clip | null {
  const at = b?.pack.sound[day]?.j[key];
  return at ? { book: `j${day}`, version: b!.version, from: at[0], to: at[0] + at[1] } : null;
}
