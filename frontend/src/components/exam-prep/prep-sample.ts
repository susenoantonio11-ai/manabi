/** Contoh hasil di halaman Persiapan (docs/129), dipakai hanya selama siswa belum menjawab soal dan selalu ditandai contoh. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PrepAnalysis, PrepPick } from "@/lib/prep-schemas";
import type { Category } from "@/lib/schemas";
import type { Mondai, SheetRow } from "./prep-data";

const bar = (key: string, right: number, total: number) => ({ key, right, total });
const pick = (key: string, wrong: number, total: number, more: Partial<PrepPick> = {}): PrepPick => ({ key, other: null, kind: null, note: null, wrong, total, ids: [], ...more });
const none: PrepAnalysis = { bars: [], picks: [], times: [], heard: [] };

const NOTES: Record<AuthLocale, { grammar: string[]; words: string[] }> = {
  id: { grammar: ["Lihat hasilnya dulu. Baik memakai おかげで, buruk memakai せいで.", "うちに dipakai kalau keadaannya nanti berubah."], words: ["混雑 untuk tempat yang penuh, 渋滞 hanya untuk kendaraan.", "約束 janji dengan orang, 予約 memesan tempat atau jadwal."] },
  en: { grammar: ["Look at the result first. Good results take おかげで, bad ones せいで.", "うちに is used when the situation will change later."], words: ["混雑 is for crowded places, 渋滞 only for vehicles.", "約束 is a promise with a person, 予約 books a seat or a time."] },
  ja: { grammar: ["まず結果を見ます。良い結果は「おかげで」、悪い結果は「せいで」です。", "「うちに」は、あとで状態が変わるときに使います。"], words: ["「混雑」は場所、「渋滞」は車だけに使います。", "「約束」は人と、「予約」は席や時間に使います。"] },
};

/** Angka contoh untuk bentuk soal yang ada di ujian, supaya batangnya terisi. */
const DONE = [[9, 12], [5, 10], [7, 9], [4, 8], [8, 10], [6, 7], [5, 9]];
export const sampleRows = (rows: SheetRow[]): SheetRow[] => {
  let i = 0;
  return rows.map((r) => ({ ...r, mondai: r.mondai.filter((m) => m.exam).map((m): Mondai => {
    const [right, total] = DONE[i++ % DONE.length];
    return { ...m, alone: right - 1, helped: 1, again: total - right, fresh: 3 };
  }) }));
};

export function sampleAnalysis(cat: Category, rows: SheetRow[], locale: AuthLocale): PrepAnalysis {
  const { grammar, words } = NOTES[locale];
  const names = rows.flatMap((r) => r.mondai.filter((m) => m.category === cat && m.exam).map((m) => m.mondai));
  if (cat === "kanji") return { ...none, bars: [bar("long", 5, 8), bar("similar", 5, 7), bar("voiced", 6, 7), bar("okurigana", 6, 6)], picks: [pick("つうきん", 3, 8, { other: "つきん", kind: "long" }), pick("待つ", 2, 7, { other: "持つ", kind: "similar" })] };
  if (cat === "vocabulary") return { ...none, bars: [bar("mixed", 9, 14), bar("kanji", 8, 12), bar("katakana", 10, 11)], picks: [pick("混雑", 3, 5, { other: "渋滞", note: words[0] }), pick("約束", 2, 4, { other: "予約", note: words[1] })] };
  if (cat === "grammar") return { ...none, picks: [pick("おかげで", 3, 4, { other: "せいで", note: grammar[0] }), pick("うちに", 2, 3, { other: "間に", note: grammar[1] })] };
  if (cat === "reading") return { ...none, times: names.map((mondai, i) => ({ mondai, seconds: [95, 170, 210, 120, 185, 150][i % 6], count: 6 })), picks: [pick("ref", 3, 7), pick("why", 2, 9)] };
  return { ...none, heard: names.map((mondai, i) => ({ mondai, once: [5, 3, 1, 5, 7][i % 5], twice: 2, script: 1, wrong: [1, 4, 2, 1, 3][i % 5] })), picks: [pick("change", 4, 9), pick("number", 3, 7)] };
}
