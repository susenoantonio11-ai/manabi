/** Soal kuis kosakata dari kata nyata di satu set (docs/114). Pengecohnya dihitung di sini, tanpa AI. */
import type { VocabExample, VocabWord } from "@/lib/vocab-schemas";
import { kanjiOf } from "./vocab-class-data";

export type QuizItem = { word: VocabWord; options: string[]; answer: number };

export function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const PLAIN = "かきくけこさしすせそたちつてとはひふへほ";
const VOICED = "がぎぐげござじずぜぞだぢづでどばびぶべぼ";

/** Pisahkan bacaan bagian kanji dan okurigana: 食べる, たべる -> た + べる. */
export function splitReading(term: string, reading: string): [string, string] {
  let n = 0;
  while (n < term.length && n < reading.length - 1 && term.at(-1 - n) === reading.at(-1 - n)) n++;
  return [reading.slice(0, reading.length - n), reading.slice(reading.length - n)];
}

/** Bacaan yang salah tetapi mirip: っ kecil, bunyi panjang, dan tanda ゛ yang sering tertukar. */
export function nearReadings(base: string): string[] {
  const out: string[] = [];
  const chars = [...base];
  if (base.includes("っ")) out.push(base.replace("っ", ""), base.replace("っ", "つ"));
  else if (/^.[かきくけこさしすせそたちつてと]/.test(base)) out.push(`${chars[0]}っ${chars.slice(1).join("")}`);
  if (/[うい]$/.test(base) && chars.length > 2) out.push(base.slice(0, -1));
  else if (/[おこごそぞとどのほぼもよょろゅゆくぐすずつぬふぶむる]$/.test(base)) out.push(`${base}う`);
  chars.forEach((c, i) => {
    const swap = PLAIN.includes(c) ? VOICED[PLAIN.indexOf(c)] : VOICED.includes(c) ? PLAIN[VOICED.indexOf(c)] : null;
    if (swap) out.push(chars.map((x, j) => (j === i ? swap : x)).join(""));
  });
  return [...new Set(out)].filter((x) => x && x !== base);
}

function options(answer: string, wrong: string[]) {
  const picked = [...new Set(wrong)].filter((x) => x && x !== answer).slice(0, 3);
  if (picked.length < 3) return null;
  const all = shuffle([answer, ...picked]);
  return { options: all, answer: all.indexOf(answer) };
}

export function readingItem(w: VocabWord, pool: VocabWord[]): QuizItem | null {
  if (!kanjiOf(w.term).length) return null;
  const [base, tail] = splitReading(w.term, w.reading);
  // Bacaan lain yang juga benar untuk tulisan yang sama tidak boleh menjadi pengecoh
  const valid = new Set(pool.filter((x) => x.term === w.term).map((x) => x.reading));
  const others = shuffle(pool.filter((x) => kanjiOf(x.term).length)).map((x) => splitReading(x.term, x.reading)[0]);
  const sameLength = others.filter((x) => Math.abs(x.length - base.length) <= 1);
  const wrong = [...shuffle(nearReadings(base)).slice(0, 2), ...sameLength, ...others].map((x) => x + tail).filter((x) => !valid.has(x));
  const o = options(w.reading, wrong);
  return o && { word: w, ...o };
}

const partsOf = (x: VocabWord) => [...x.meanings_en, ...(x.meaning_id ?? "").split(/[,;/]/)].map((s) => s.trim().toLowerCase()).filter(Boolean);

/** Arti semua kata di kuis, selalu satu bahasa (docs/169). */
type MeaningText = (w: VocabWord) => string;

export function meaningItem(w: VocabWord, pool: VocabWord[], meaningOf: MeaningText): QuizItem | null {
  const answer = meaningOf(w);
  if (!answer) return null;
  // Kata yang artinya beririsan (misalnya sinonim) dilewati, supaya jawabannya hanya satu
  const mine = new Set(partsOf(w));
  const rest = shuffle(pool.filter((x) => x.term !== w.term && !partsOf(x).some((p) => mine.has(p))));
  const o = options(answer, [...rest.filter((x) => x.category === w.category), ...rest].map(meaningOf));
  return o && { word: w, ...o };
}

/** Bacaan ke tulisan. Kata lain yang bacaannya sama tidak boleh menjadi pengecoh. */
export function writingItem(w: VocabWord, pool: VocabWord[]): QuizItem | null {
  if (!kanjiOf(w.term).length) return null;
  const mine = kanjiOf(w.term);
  const rest = shuffle(pool.filter((x) => kanjiOf(x.term).length && x.reading !== w.reading));
  const near = (x: VocabWord) => (kanjiOf(x.term).some((c) => mine.includes(c)) ? 0 : x.term.length === w.term.length ? 1 : 2);
  const o = options(w.term, rest.sort((a, b) => near(a) - near(b)).map((x) => x.term));
  return o && { word: w, ...o };
}

/** Arti ke kata Jepang. Kata yang artinya beririsan dilewati, sama dengan meaningItem. */
export function wordItem(w: VocabWord, pool: VocabWord[], meaningOf: MeaningText): QuizItem | null {
  if (!meaningOf(w)) return null;
  const mine = new Set(partsOf(w));
  const rest = shuffle(pool.filter((x) => x.term !== w.term && !partsOf(x).some((p) => mine.has(p))));
  const o = options(w.term, [...rest.filter((x) => x.category === w.category), ...rest].map((x) => x.term));
  return o && { word: w, ...o };
}

export type Cloze = { before: string; mark: string; after: string; changed: boolean; example: VocabExample };

/** Kalimat contoh yang katanya ditutup. changed = kata berubah bentuk di kalimat, jadi hanya batangnya yang ditutup. */
export function clozeOf(term: string, examples: VocabExample[]): Cloze | null {
  const stem = kanjiOf(term).length ? term.replace(/[ぁ-ん]+$/, "") : "";
  for (const form of [term, stem]) {
    if (!form) continue;
    for (const example of examples) {
      const { ja, tokens } = example;
      // Awal kata menurut analisis kalimat, supaya 上 tidak ditutup di dalam 上手
      const starts = tokens.reduce<number[]>((a, x) => [...a, a.at(-1)! + x.s.length], [0]);
      const at = [...ja.matchAll(new RegExp(form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"))].map((m) => m.index);
      const index = at.find((i) => starts.includes(i) && (form.length > 1 || starts.includes(i + form.length))) ?? (form.length > 1 ? at[0] : undefined);
      if (index !== undefined) return { before: ja.slice(0, index), mark: form, after: ja.slice(index + form.length), changed: form !== term, example };
    }
  }
  return null;
}
