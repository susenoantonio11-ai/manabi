// Kerangka kurikulum Introduce to Japanese (docs/139): hanya judul bagian, supaya setiap QR di buku cetak langsung mengenali harinya walau
// pembacanya belum masuk. Isi buku berhak cipta dan TIDAK BOLEH ditulis di repo, tempatnya di object storage. curriculum-outline.json
// dibuat oleh alat/paket.py di folder sumber buku.
import n4 from "./curriculum-n4-outline.json";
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

export type Section = { id: string; kind: "day" | "letters" | "part" | "lesson"; n: number; title: string; day?: number };
/** key: huruf atau tahap untuk buku pertama, "w3" = minggu 3 di buku N4. */
export type Group = { key: "open" | StageId | "end" | `w${number}`; sections: Section[] };
export type BookSlug = "introduce-to-japanese" | "bunpou-n4";
export type Book = {
  slug: BookSlug;
  name: string;
  /** Tanda halaman penjelasannya, kosong = alamat tanpa tanda. */
  home: string;
  first: string;
  /** Bagian yang dibuka tombol daftar isi. */
  contents: string;
  groups: Group[];
  sections: Section[];
  /** Tempat menyimpan bagian terakhir yang dibaca di perangkat ini. */
  last: string;
};
const day = (d: (typeof DAYS)[number]): Section => ({ id: `hari-${d.n}`, kind: "day", n: d.n, title: d.t, day: d.n });
const letters = (l: (typeof LETTERS)[number]): Section => ({ id: l.id, kind: "letters", n: Number(l.id.slice(1)), title: l.t, day: l.d });
const part = (id: string): Section => ({ id, kind: "part", n: 0, title: PARTS.find((p) => p.id === id)?.t ?? id });
const partsBetween = (a: string, b?: string) => {
  const ids = PARTS.map((p) => p.id);
  return ids.slice(ids.indexOf(a), b ? ids.indexOf(b) : undefined).map(part);
};
const daysOf = (from: number, to: number) => DAYS.slice(from - 1, to).flatMap((d) => [day(d), ...LETTERS.filter((l) => l.d === d.n).map(letters)]);

/** Semua bagian menurut urutan buku, dikelompokkan untuk pemilih bagian. */
const GROUPS: Group[] = [
  { key: "open", sections: partsBetween("sampul", "tahap-1") },
  { key: 1, sections: [...partsBetween("tahap-1", "gerbang-1"), ...daysOf(1, 15), ...partsBetween("gerbang-1", "tahap-2")] },
  { key: 2, sections: [part("tahap-2"), ...daysOf(16, 30), ...partsBetween("gerbang-2", "tahap-3")] },
  { key: 3, sections: [part("tahap-3"), ...daysOf(31, 45), ...partsBetween("gerbang-3", "tahap-4"), ...daysOf(46, 55)] },
  { key: 4, sections: [part("tahap-4"), ...daysOf(56, 65), part("gerbang-4")] },
  { key: "end", sections: partsBetween("pola") },
];
export const INTRO: Book = { slug: "introduce-to-japanese", name: "Introduce to Japanese", home: "", first: "hari-1", contents: "isi", groups: GROUPS, sections: GROUPS.flatMap((g) => g.sections), last: "manabi.curriculum.last" };

// ---------- 文法 N4 (docs/144). Tanda #n4-1 sampai #n4-120 TERCETAK sebagai QR di empat jilidnya, jangan diubah. ----------
export const N4_WEEKS = n4.weeks;
export const N4_LESSONS = n4.lessons;
export const N4_VOLUMES: StageId[] = [1, 2, 3, 4];
export const N4_FACTS = { patterns: n4.lessons.filter((l) => l.k === "p").length, weeks: n4.weeks.length, questions: 1255, volumes: 4 };
const n4Part = (id: string): Section => ({ id, kind: "part", n: 0, title: n4.parts.find((p) => p.id === id)?.t ?? id });
const n4Groups: Group[] = [
  { key: "open", sections: [n4Part("n4-cara")] },
  ...n4.weeks.map((w): Group => ({ key: `w${w.n}`, sections: [n4Part(`n4-minggu-${w.n}`), ...n4.lessons.filter((l) => l.w === w.n).map((l): Section => ({ id: `n4-${l.n}`, kind: "lesson", n: l.n, title: l.p }))] })),
  { key: "end", sections: n4.parts.filter((p) => /^n4-(daftar|rujukan|lisensi)/.test(p.id)).map((p) => n4Part(p.id)) },
];
export const BUNPOU: Book = { slug: "bunpou-n4", name: "文法 N4", home: "#bunpou-n4", first: "n4-1", contents: "n4-daftar-1", groups: n4Groups, sections: n4Groups.flatMap((g) => g.sections), last: "manabi.curriculum.last.n4" };

export const BOOKS = [INTRO, BUNPOU];
/** Buku yang dimaksud tanda # di alamat: semua tanda buku N4 berawalan n4- atau berakhiran -n4. */
export const bookOfHash = (hash: string): Book => (/^#(n4-|.*-n4$)/.test(hash) ? BUNPOU : INTRO);
const BY_ID = new Map(BOOKS.flatMap((b) => b.sections).map((s) => [s.id, s]));

/** Bagian dari tanda # di alamat. latihan-16 ada di dalam hari-16, ref-12 di dalam daftar pustaka. */
export function sectionOf(hash: string, anchors: Record<string, string> = {}): Section | null {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  const inside = /^latihan-(\d+)$/.exec(id);
  return BY_ID.get(id) ?? BY_ID.get(anchors[id] ?? (inside ? `hari-${inside[1]}` : /^ref-\d+$/.test(id) ? "pustaka" : "")) ?? null;
}
