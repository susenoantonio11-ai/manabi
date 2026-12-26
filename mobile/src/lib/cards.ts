/** Kartu kata di ponsel. Jadwal ulangnya disimpan di sini, jadi jalan tanpa internet. Kata dari Vocabulary dan Kanji juga dikirim ke server. */
import { api } from "./api";
import { atom } from "./atom";
import { queue } from "./outbox";

export type Card = {
  id: string;
  ja: string;
  read: string;
  mean: string;
  /** Pelajaran asalnya, untuk tulisan di atas kartu. */
  from: string;
  /** Kata tunggal yang bisa diucapkan. */
  clip?: string;
  /** Nilai yang ikut dikirim ke server. */
  grade?: { path: string; body: Record<string, unknown> };
};
export type Kept = Card & { step: number; due: number };
export const cardsAtom = atom<Record<string, Kept>>("cards", {}, true);

const DAY = 86_400_000;
/** Jarak ulang dalam hari setelah diingat berturut-turut. */
export const LADDER = [0, 1, 3, 7, 14, 30] as const;

export const addCards = (list: Card[]) =>
  cardsAtom.set((all) => {
    const next = { ...all };
    for (const c of list) next[c.id] = { ...(next[c.id] ?? { step: 0, due: Date.now() }), ...c };
    return next;
  });

const midnight = (t: number) => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
export function graded(card: Kept, known: boolean, now = Date.now()): Kept {
  if (!known) return { ...card, step: 0, due: now };
  const step = Math.min(card.step + 1, LADDER.length - 1);
  return { ...card, step, due: midnight(now) + LADDER[step] * DAY };
}
export type Grade = "again" | "hard" | "good" | "easy";
/** Kartu dari server yang baru dinilai ikut disimpan di ponsel, jadi pengingatnya jalan juga. */
export function answer(card0: Card, grade: Grade) {
  const id = card0.id;
  const known = grade === "good" || grade === "easy";
  if (!cardsAtom.get()[id]) addCards([card0]);
  const card = cardsAtom.get()[id];
  if (!card) return;
  const next = graded(card, known);
  // Sulit: diulang besok tanpa turun ke awal. Mudah: naik satu tangga lagi
  const step = grade === "hard" ? Math.max(1, card.step) : grade === "easy" ? Math.min(next.step + 1, LADDER.length - 1) : next.step;
  cardsAtom.set((all) => ({ ...all, [id]: grade === "hard" ? { ...card, step, due: midnight(Date.now()) + DAY } : grade === "easy" ? { ...next, step, due: midnight(Date.now()) + LADDER[step] * DAY } : next }));
  if (card.grade) queue({ kind: "send", path: card.grade.path, method: "POST", body: { ...card.grade.body, grade } });
}
export const dueCards = (all: Record<string, Kept>, at = Date.now()) =>
  Object.values(all)
    .filter((c) => c.due <= at)
    .sort((a, b) => a.due - b.due);

export type Word = { vocabulary_id: string | null; card_id: string | null; term: string; reading: string; meaning_id: string | null; meanings_en: string[]; example: { ja: string; reading: string | null; id: string | null; en: string | null } | null };
/** Arti Inggris di kamus sering berderet panjang. Kartu cukup dua yang pertama, tanpa keterangan nomor radikal. */
export const brief = (list: string[]) => [...new Set(list.filter((m) => !/radical/.test(m)).map((m) => m.split(";")[0].trim()))].slice(0, 2).join(", ");
export const wordMean = (w: Pick<Word, "meaning_id" | "meanings_en">, lang: string) => (lang === "id" && w.meaning_id) || brief(w.meanings_en) || w.meaning_id || "";
export const wordCard = (w: Word, lang: string, from: string): Card => ({
  id: `vocab:${w.vocabulary_id ?? w.card_id}`,
  ja: w.term,
  read: w.reading,
  mean: wordMean(w, lang),
  from,
  grade: { path: "/vocab/study/grade", body: w.vocabulary_id ? { vocabulary_id: w.vocabulary_id } : { card_id: w.card_id } },
});
/** Kata yang di server sudah waktunya diulang, misalnya yang dipelajari di web. */
export async function pullDue(lang: string, from: string) {
  const { items } = await api<{ items: Word[] }>("/vocab/study?mode=due&limit=50");
  const known = cardsAtom.get();
  addCards(items.filter((w) => !known[`vocab:${w.vocabulary_id ?? w.card_id}`]).map((w) => wordCard(w, lang, from)));
}
