/** Kalimat soal dengan furigana dan terjemahan, serta bongkar soal di Ruang Belajar. Hitungannya sama dengan study-data.ts di web. */
import { once } from "@/lib/api";
import { meanOf, wordsIn } from "@/lib/dict";
import type { Token } from "@/lib/ruby";
import { useGot } from "@/lib/texts";
import { spokenOnly, type Cat, type Item, type Session } from "./model";

export type StudyState = "alone" | "helped" | "again";
export const readyAt = (total: number) => Math.ceil(total * 0.8);
export const prepOf = (s: Session) => (s.config.prep ?? null) as { mondai: Record<string, string> } | null;
export const studyOf = (s: Session) => (s.config.study ?? {}) as Record<string, { state?: StudyState; help?: boolean } | undefined>;
/** Hasil satu soal. null = belum dijawab. */
export function stateOf(s: Session, i: Item): StudyState | null {
  if (!i.answer?.selected_option_id) return null;
  const e = studyOf(s)[i.question_id];
  return e?.state ?? (!i.answer.is_correct ? "again" : e?.help ? "helped" : "alone");
}

export type SaidLine = { ja: string; tokens: Token[]; translation: string | null };
type Part = "passage" | "stem" | "options";
export type Lines = Record<Part, SaidLine[]>;
type Reader = { sentences: { ja: string; para: number; tokens: { s: string; r: string | null }[]; translation: string | null }[] };
const rows = (text: string | null | undefined) => (text ?? "").split(/\r?\n/).filter((x) => x.trim());
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7).toString(36) + s.length;

/** Furigana untuk bacaan, soal, dan pilihan dalam satu permintaan, lalu terjemahannya bila diminta. Hasilnya tersimpan di ponsel. */
export function useLines(item: Item, passage: string | null, lang: string, on: { kana: boolean; tr: boolean }) {
  const parts: Record<Part, string[]> = { passage: rows(passage), stem: rows(item.stem_ja), options: item.options.map((o) => o.text_ja.replace(/\s*\n\s*/g, " ")) };
  const text = [...parts.passage, ...parts.stem, ...parts.options].join("\n");
  const key = hash(text);
  const plain = useGot<Reader>(on.kana || on.tr ? `soal:${key}` : null, () => once<Reader>(`soal:${key}`, "/study/reader", { text, lang: "id", translate: false }));
  const tr = useGot<Reader>(on.tr ? `soal:${key}:${lang}` : null, () => once<Reader>(`soal:${key}:${lang}`, "/study/reader", { text, lang, translate: true }, (r) => r.sentences.every((s) => s.translation)));
  const from: Record<Part, number> = { passage: 0, stem: parts.passage.length, options: parts.passage.length + parts.stem.length };
  const of = (p: Part): SaidLine[] => {
    const out = (plain.data ?? tr.data)?.sentences;
    if (!out) return parts[p].map((ja) => ({ ja, tokens: [{ s: ja }], translation: null }));
    const at = out.flatMap((x, i) => (x.para >= from[p] && x.para < from[p] + parts[p].length ? [{ ja: x.ja, para: x.para, tokens: x.tokens.map((k): Token => ({ s: k.s, r: k.r ?? undefined })), translation: (on.tr && tr.data?.sentences[i]?.translation) || null }] : []));
    if (p !== "options") return at;
    // Pilihan jawaban selalu satu baris per pilihan, walau berisi dua kalimat
    return parts.options.map((ja, i) => {
      const own = at.filter((x) => x.para === from.options + i);
      return { ja, tokens: own.length ? own.flatMap((x) => x.tokens) : [{ s: ja }], translation: own.map((x) => x.translation).filter(Boolean).join(" ") || null };
    });
  };
  return { lines: { passage: of("passage"), stem: of("stem"), options: of("options") } as Lines, translating: on.tr && tr.wait, trError: on.tr ? tr.error : undefined, retry: tr.retry };
}

const HAN = /[一-龯々]/;
export const hasKanji = (x: string) => HAN.test(x);
/** Soal cara baca kanji: bacaan kata yang diuji ditutup sampai dijawab. */
export const coveredWord = (i: Item) => (i.category === "kanji" && i.target_text && hasKanji(i.target_text) ? i.target_text : null);
/** Yang dibacakan: bagian kosong menjadi jeda, kata yang diuji tidak disebut. */
export const spoken = (ja: string, covered: string | null) => (covered ? ja.replaceAll(covered, "、なになに、") : ja).replace(/[（(][\s　]*[）)]|＿+|_+/g, "、");
/** Semua yang boleh dibacakan di soal ini, satu klip per kalimat. */
export const readAloud = (item: Item, passage: string | null) => [...rows(passage), ...rows(item.stem_ja), ...item.options.filter((o) => !spokenOnly(o) && !coveredWord(item)).map((o) => o.text_ja)].map((x) => spoken(x, item.revealed ? null : coveredWord(item)));

// ---------- Bukti di bacaan ----------
const clean = (x: string) => x.replace(/[\s　、。！？「」『』（）()・…]/g, "");
/** Potongan yang sama terpanjang, hanya dihitung bila memuat kanji atau katakana. */
function overlap(a: string, b: string): number {
  let best = 0;
  for (let i = 0; i < a.length; i++) for (let n = best + 1; i + n <= a.length && b.includes(a.slice(i, i + n)); n++) if (/[一-龯々ァ-ヺー]/.test(a.slice(i, i + n))) best = n;
  return best;
}
/** Kalimat yang paling dekat dengan jawaban benar. Tidak ada yang cukup dekat = kosong, tidak ditebak. */
export function evidenceOf(item: Item, passage: SaidLine[]): number[] {
  if (!item.revealed || !passage.length) return [];
  const quotes = (`${item.why_key ?? ""} ${item.explanation ?? ""}`.match(/[一-龯ぁ-ゟァ-ヺー々０-９0-9、]{3,}/g) ?? []).map(clean).filter((q) => q.length >= 3);
  const quoted = passage.flatMap((l, i) => (quotes.some((q) => clean(l.ja).includes(q)) ? [i] : []));
  if (quoted.length && quoted.length <= 3) return quoted;
  const key = clean(item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "");
  const score = passage.map((l) => overlap(key, clean(l.ja)));
  const top = Math.max(0, ...score);
  return top >= Math.min(3, Math.max(2, Math.ceil(key.length / 3))) ? score.flatMap((x, i) => (x === top ? [i] : [])).slice(0, 2) : [];
}
const LINK_WORDS = {
  but: ["しかし", "でも", "けれど", "ところが", "ただ、", "それでも", "とはいえ", "一方"],
  so: ["だから", "そのため", "したがって", "それで", "そこで", "その結果"],
  for: ["たとえば", "例えば"],
  also: ["また", "さらに", "そのうえ", "しかも", "それに"],
  sum: ["つまり", "要するに", "このように"],
  then: ["その代わり", "そして", "それから", "じゃあ", "では"],
  now: ["今では", "今は", "最近"],
};
type LinkKind = keyof typeof LINK_WORDS;
/** Kata penghubung di awal kalimat, juga sesudah nama pembicara. */
const LINKS = (Object.keys(LINK_WORDS) as LinkKind[]).map((k) => [k, new RegExp(`^[「『　\\s]*(?:[^：:]{1,8}[：:])?\\s*(?:${LINK_WORDS[k].join("|")})`)] as const);
export const linkOf = (ja: string) => LINKS.find(([, r]) => r.test(ja))?.[0] ?? null;

/** Kalimat aslinya dipotong per kata berkanji, untuk disusun kembali. null = kalimatnya terlalu pendek. */
export function orderPieces(stem: SaidLine[], answer: string): { head: string; pieces: string[]; tail: string } | null {
  const all = stem.length === 1 ? stem[0].tokens : [];
  const full = all.map((x) => x.s).join("");
  const blank = /[（(][\s　]*[）)]|＿+|_{2,}/.exec(full);
  if (!blank || /[★＊*]/.test(full)) return null;
  const pieces: string[] = [];
  const add = (from: number, to: number) => {
    let at = 0;
    let open = false;
    for (const x of all) {
      const a = Math.max(at, from);
      const b = Math.min(at + x.s.length, to);
      const text = b > a ? x.s.slice(a - at, b - at) : "";
      at += x.s.length;
      if (!text) continue;
      if (x.r || !open) pieces.push(text);
      else pieces[pieces.length - 1] += text;
      open = true;
    }
  };
  add(0, blank.index);
  const before = pieces.length;
  add(blank.index + blank[0].length, full.length);
  // Tanda baca dan akhiran tepat sesudah bagian kosong menempel ke jawabannya
  const glue = pieces[before] && !hasKanji(pieces[before]) ? pieces.splice(before, 1)[0] : "";
  pieces.splice(before, 0, answer + glue);
  if (pieces.length < 5) return null;
  const start = Math.max(0, Math.min(before - 2, pieces.length - 5));
  const mid = pieces.slice(start, start + 4);
  if (new Set(mid).size < 4) return null;
  return { head: pieces.slice(0, start).join(""), pieces: mid, tail: pieces.slice(start + 4).join("") };
}
/** Urutan acak yang tetap untuk satu soal, tidak pernah sama dengan jawabannya. */
export const shuffled = (seed: string) => [[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 0, 2], [2, 3, 1, 0]][[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
export const clsName = (text: { cls: Record<Cat, string>; jftCls: Record<Cat, string> }, exam: string, cat: Cat) => (exam === "jft" ? text.jftCls : text.cls)[cat];
/** Paling banyak enam kata kanji atau katakana dari naskahnya, tanpa menampilkan kalimatnya. */
export const useKeywords = (text: string, lang: string) => useGot(`kunci:${lang}:${hash(text)}`, async () => (await wordsIn(text, lang)).filter((w) => /[\p{Script=Han}\p{Script=Katakana}]/u.test(w.word)).slice(0, 6).map((w) => ({ word: w.word, reading: w.reading, mean: meanOf(w) })));
