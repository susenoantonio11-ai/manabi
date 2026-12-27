import type { Question } from "./model";

export function shuffled<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
type Item = { ja: string; mean: string };
/** Pengecoh yang tulisan dan artinya berbeda dari jawabannya, dan berbeda satu sama lain. */
export const others = <T extends Item>(x: T, pool: readonly T[], n: number): T[] =>
  shuffled(pool)
    .filter((y, i, all) => y.ja !== x.ja && y.mean !== x.mean && all.findIndex((z) => z.ja === y.ja || z.mean === y.mean) === i)
    .slice(0, n);

/** Mengacak pilihan. Soal yang pilihannya kurang dari dua tidak dipakai. */
export function mixed(q: Question): Question[] {
  if (q.options.length < 2 || new Set(q.options).size < q.options.length) return [];
  const order = shuffled(q.options.map((_, i) => i));
  return [{ ...q, options: order.map((i) => q.options[i]), sub: q.sub && order.map((i) => q.sub![i]), answer: order.indexOf(q.answer) }];
}
/** Bergantian dari setiap jenis soal, supaya sepuluh menit pun tidak hanya satu jenis. */
export function weave(kinds: Question[][], size: number): Question[] {
  const rows = kinds.map(shuffled);
  const out: Question[] = [];
  for (let i = 0; out.length < size && rows.some((r) => r.length > i); i++) for (const r of rows) if (r[i] && out.length < size) out.push(r[i]);
  return out;
}
