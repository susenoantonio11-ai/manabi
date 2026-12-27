/** Kamus server (JMdict): satu kata, artinya, lalu disimpan ke Favorit atau dijadikan kartu. */
import { api } from "./api";
import { addCards } from "./cards";

export type Entry = { word: string; reading: string; en: string[]; meaning: string | null; ai: boolean; example: { ja: string; en: string | null; translation: string | null } | null };
export const idOf = (w: Entry) => `${w.word}|${w.reading}`;
export const meanOf = (w: Entry) => w.meaning || w.en.slice(0, 3).join(", ");
/** Kata-kata di dalam satu teks, dalam bentuk kamusnya. */
export const wordsIn = (text: string, lang: string) => api<{ items: Entry[] }>("/study/dictionary/board", { method: "POST", body: { text: text.slice(0, 2000), lang } }).then((r) => r.items);
export const lookUp = (q: string, lang: string) => api<{ items: Entry[] }>(`/study/dictionary?q=${encodeURIComponent(q)}&lang=${lang}`).then((r) => r.items);
/** Arti yang belum ada diterjemahkan AI sekali, lalu disimpan server untuk semua siswa. */
export const translated = (list: Entry[], lang: string) => api<{ items: Entry[] }>("/study/dictionary/translate", { method: "POST", body: { words: list.slice(0, 12).map((x) => [x.word, x.reading]), lang } }).then((r) => r.items);

/** true = baru disimpan, false = sudah ada. */
export async function favorite(w: Entry, from: string): Promise<boolean> {
  const r = await api<{ status: string; card?: { id: string } | null }>("/collect/quick", { method: "POST", body: { text: w.word, kind: "vocabulary", context: { selected_text: w.word, source_module: "library", source_label: from.slice(0, 120) } } });
  // Diberi bintang juga, supaya muncul di Favorit dan di pilihan favorit web
  if (r.card) await api(`/vocab/my/${r.card.id}`, { method: "PATCH", body: { bookmarked: true } });
  return r.status === "saved";
}
export const toCard = (w: Entry, from: string) => addCards([{ id: `dict:${idOf(w)}`, ja: w.word, read: w.reading, mean: meanOf(w), from }]);
