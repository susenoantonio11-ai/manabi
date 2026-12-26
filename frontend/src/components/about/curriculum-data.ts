// Kerangka kurikulum Introduce to Japanese (docs/138): hanya judul bagian, supaya setiap QR di buku cetak langsung mengenali harinya walau
// pembacanya belum masuk. Isi buku berhak cipta dan TIDAK BOLEH ditulis di repo, tempatnya di object storage. curriculum-outline.json
// dibuat oleh alat/paket.py di folder sumber buku.
import outline from "./curriculum-outline.json";

export const CURRICULUM_PATH = "/about/kurikulum";
export type StageId = 1 | 2 | 3 | 4;
export type Week = { n: number; stage: StageId; from: number; to: number; kanji: number; gate?: 1 | 2 | 3 | 4 };

const GATES: Record<number, Week["gate"]> = { 3: 1, 6: 2, 9: 3, 13: 4 };
const KANJI = [0, 0, 0, 30, 30, 24, 30, 30, 24, 30, 30, 0, 0];
const stageOf = (week: number): StageId => (week <= 3 ? 1 : week <= 6 ? 2 : week <= 11 ? 3 : 4);
export const WEEKS: Week[] = KANJI.map((kanji, i) => ({ n: i + 1, stage: stageOf(i + 1), from: i * 5 + 1, to: i * 5 + 5, kanji, gate: GATES[i + 1] }));
export const STAGES: StageId[] = [1, 2, 3, 4];
export const FACTS = { days: outline.days.length, letters: outline.letters.length, kanji: KANJI.reduce((a, b) => a + b, 0), gates: 4 };

export const DAYS = outline.days;
export const LETTERS = outline.letters;
const PARTS = outline.parts;

export type Section = { id: string; kind: "day" | "letters" | "part"; n: number; title: string; day?: number };
const day = (d: (typeof DAYS)[number]): Section => ({ id: `hari-${d.n}`, kind: "day", n: d.n, title: d.t, day: d.n });
const letters = (l: (typeof LETTERS)[number]): Section => ({ id: l.id, kind: "letters", n: Number(l.id.slice(1)), title: l.t, day: l.d });
const part = (id: string): Section => ({ id, kind: "part", n: 0, title: PARTS.find((p) => p.id === id)?.t ?? id });
const partsBetween = (a: string, b?: string) => {
  const ids = PARTS.map((p) => p.id);
  return ids.slice(ids.indexOf(a), b ? ids.indexOf(b) : undefined).map(part);
};
const daysOf = (from: number, to: number) => DAYS.slice(from - 1, to).flatMap((d) => [day(d), ...LETTERS.filter((l) => l.d === d.n).map(letters)]);

/** Semua bagian menurut urutan buku, dikelompokkan untuk pemilih bagian. */
export const GROUPS: { key: "open" | StageId | "end"; sections: Section[] }[] = [
  { key: "open", sections: partsBetween("sampul", "tahap-1") },
  { key: 1, sections: [...partsBetween("tahap-1", "gerbang-1"), ...daysOf(1, 15), ...partsBetween("gerbang-1", "tahap-2")] },
  { key: 2, sections: [part("tahap-2"), ...daysOf(16, 30), ...partsBetween("gerbang-2", "tahap-3")] },
  { key: 3, sections: [part("tahap-3"), ...daysOf(31, 45), ...partsBetween("gerbang-3", "tahap-4"), ...daysOf(46, 55)] },
  { key: 4, sections: [part("tahap-4"), ...daysOf(56, 65), part("gerbang-4")] },
  { key: "end", sections: partsBetween("pola") },
];
export const SECTIONS: Section[] = GROUPS.flatMap((g) => g.sections);
const BY_ID = new Map(SECTIONS.map((s) => [s.id, s]));

/** Bagian dari tanda # di alamat. latihan-16 ada di dalam hari-16, ref-12 di dalam daftar pustaka. */
export function sectionOf(hash: string, anchors: Record<string, string> = {}): Section | null {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  const inside = /^latihan-(\d+)$/.exec(id);
  return BY_ID.get(id) ?? BY_ID.get(anchors[id] ?? (inside ? `hari-${inside[1]}` : /^ref-\d+$/.test(id) ? "pustaka" : "")) ?? null;
}
