// Kerangka kurikulum Introduce to Japanese (docs/139): hanya judul bagian, supaya setiap QR di buku cetak langsung mengenali harinya walau
// pembacanya belum masuk. Isi buku berhak cipta dan TIDAK BOLEH ditulis di repo, tempatnya di object storage. curriculum-outline.json
// dibuat oleh alat/paket.py di folder sumber buku.
import d5 from "./curriculum-d5-outline.json";
import jft from "./curriculum-jft-outline.json";
import n1 from "./curriculum-n1-outline.json";
import n2 from "./curriculum-n2-outline.json";
import n3 from "./curriculum-n3-outline.json";
import n4 from "./curriculum-n4-outline.json";
import outline from "./curriculum-outline.json";
import w5 from "./curriculum-w5-outline.json";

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
/** key: huruf atau tahap untuk buku pertama, "w3" = minggu 3 di buku tata bahasa. */
export type Group = { key: "open" | StageId | "end" | `w${number}`; sections: Section[] };
export type BookSlug = "introduce-to-japanese" | "bunpou-n4" | "bunpou-n3" | "bunpou-n2" | "bunpou-n1" | "dokkai-n5" | "jft-a2" | "kaiwa-n5";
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

// ---------- 文法 N4, N3, N2, dan N1 (docs/144, docs/146, docs/150, docs/157). Tanda #n4-1 sampai #n4-120, #n3-1 sampai #n3-152, #n2-1 sampai #n2-150, dan #n1-1 sampai #n1-149 TERCETAK sebagai QR, jangan diubah. ----------
export const VOLUMES: StageId[] = [1, 2, 3, 4];
/** Buku berjilid: tata bahasa (empat jilid) dan membaca (dua jilid, docs/161). */
export type GrammarBook = Book & {
  /** exam = buku persiapan ujian (docs/192): kelompoknya bagian ujian, bukan minggu, dan tidak punya level JLPT (0). */
  kind: "grammar" | "reading" | "exam" | "conversation";
  level: 5 | 4 | 3 | 2 | 1 | 0;
  prefix: "n4" | "n3" | "n2" | "n1" | "d5" | "jft" | "w5";
  volumes: StageId[];
  weeks: { n: number; t: string; j: number }[];
  lessons: { n: number; w: number; m: number; k: string; p: string; t: string }[];
  facts: { patterns: number; weeks: number; questions: number; volumes: number };
};
function grammarBook(level: 4 | 3 | 2 | 1, slug: BookSlug, questions: number, { weeks, lessons, parts }: typeof n4): GrammarBook {
  const prefix = `n${level}` as const;
  const named = (id: string): Section => ({ id, kind: "part", n: 0, title: parts.find((p) => p.id === id)?.t ?? id });
  const parted = (keys: string) => parts.filter((p) => new RegExp(`^n\\d-(${keys})`).test(p.id)).map((p) => named(p.id));
  const known = new Set(parts.map((p) => p.id));
  /** Pelajaran satu minggu. Halaman pemanasan (di buku N3, N2, dan N1) berada tepat sebelum pola pertama pertemuannya. */
  const lessonsOf = (week: number) =>
    lessons.filter((l) => l.w === week).flatMap((l, i, own): Section[] => {
      const opening = `${prefix}-pertemuan-${l.m}`;
      const lesson: Section = { id: `${prefix}-${l.n}`, kind: "lesson", n: l.n, title: l.p };
      return own[i - 1]?.m !== l.m && known.has(opening) ? [named(opening), lesson] : [lesson];
    });
  const groups: Group[] = [
    { key: "open", sections: parted("penerbit|cara") },
    ...weeks.map((w): Group => ({ key: `w${w.n}`, sections: [named(`${prefix}-minggu-${w.n}`), ...lessonsOf(w.n)] })),
    { key: "end", sections: parted("daftar|rujukan|lisensi") },
  ];
  return {
    slug, level, prefix, weeks, lessons, groups,
    kind: "grammar",
    volumes: VOLUMES,
    name: `文法 N${level}`,
    home: `#bunpou-${prefix}`,
    first: `${prefix}-1`,
    contents: `${prefix}-daftar-1`,
    sections: groups.flatMap((g) => g.sections),
    last: `manabi.curriculum.last.${prefix}`,
    facts: { patterns: lessons.filter((l) => l.k === "p").length, weeks: weeks.length, questions, volumes: VOLUMES.length },
  };
}
export const GRAMMAR_BOOKS = [grammarBook(4, "bunpou-n4", 1255, n4), grammarBook(3, "bunpou-n3", 1585, n3), grammarBook(2, "bunpou-n2", 1560, n2), grammarBook(1, "bunpou-n1", 1540, n1)];
/** Buku tata bahasa untuk satu level JLPT, kosong = level itu belum punya buku. */
export const grammarBookOf = (level: number) => GRAMMAR_BOOKS.find((b) => b.level === level);

// ---------- 読解 N5 (docs/161). Tanda #d5-1 sampai #d5-40 TERCETAK sebagai QR di dua jilidnya, jangan diubah. ----------
function readingBook(level: 5, slug: BookSlug, questions: number, { weeks, lessons, parts }: typeof d5): GrammarBook {
  const prefix = `d${level}` as const;
  const named = (id: string): Section => ({ id, kind: "part", n: 0, title: parts.find((p) => p.id === id)?.t ?? id });
  const groups: Group[] = [
    { key: "open", sections: [named(`${prefix}-penerbit`), named(`${prefix}-cara`)] },
    ...weeks.map((w): Group => ({ key: `w${w.n}`, sections: [named(`${prefix}-minggu-${w.n}`), ...lessons.filter((l) => l.w === w.n).map((l): Section => ({ id: `${prefix}-${l.n}`, kind: "lesson", n: l.n, title: l.t }))] })),
    { key: "end", sections: [named(`${prefix}-rujukan`)] },
  ];
  const volumes = [...new Set(weeks.map((w) => w.j))] as StageId[];
  return {
    slug, level, prefix, weeks, groups, volumes,
    kind: "reading",
    lessons: lessons.map((l) => ({ n: l.n, w: l.w, m: l.n, k: l.k, p: l.t, t: "" })),
    name: `読解 N${level}`,
    home: `#dokkai-n${level}`,
    first: `${prefix}-1`,
    contents: `${prefix}-cara`,
    sections: groups.flatMap((g) => g.sections),
    last: `manabi.curriculum.last.${prefix}`,
    facts: { patterns: lessons.length, weeks: weeks.length, questions, volumes: volumes.length },
  };
}
export const READING_BOOKS = [readingBook(5, "dokkai-n5", 600, d5)];
/** Buku membaca untuk satu level JLPT, kosong = level itu belum punya buku. */
export const readingBookOf = (level: number) => READING_BOOKS.find((b) => b.level === level);

// ---------- Persiapan JFT-Basic A2 (docs/192). Tanda #jft-1 sampai #jft-60 TERCETAK sebagai QR di bukunya, jangan diubah. ----------
/** Satu jilid, 12 minggu. Kelompoknya enam bagian buku: pengantar, empat bagian ujian, lalu simulasi. */
function examBook(slug: BookSlug, questions: number, { weeks, lessons, parts }: typeof jft): GrammarBook {
  const prefix = "jft" as const;
  const named = (id: string): Section => ({ id, kind: "part", n: 0, title: parts.find((p) => p.id === id)?.t ?? id });
  const groups: Group[] = [
    { key: "open", sections: [named(`${prefix}-penerbit`), named(`${prefix}-cara`)] },
    ...weeks.map((w): Group => ({ key: `w${w.n}`, sections: [named(`${prefix}-bagian-${w.n}`), ...lessons.filter((l) => l.w === w.n).map((l): Section => ({ id: `${prefix}-${l.n}`, kind: "lesson", n: l.n, title: l.t }))] })),
    { key: "end", sections: [named(`${prefix}-rujukan`)] },
  ];
  return {
    slug, prefix, weeks, groups,
    kind: "exam",
    level: 0,
    volumes: [1],
    lessons: lessons.map((l) => ({ n: l.n, w: l.w, m: l.n, k: l.k, p: l.t, t: "" })),
    name: "Persiapan JFT-Basic A2",
    home: "#jft-a2",
    first: `${prefix}-1`,
    contents: `${prefix}-cara`,
    sections: groups.flatMap((g) => g.sections),
    last: `manabi.curriculum.last.${prefix}`,
    facts: { patterns: lessons.length, weeks: 12, questions, volumes: 1 },
  };
}
export const JFT_BOOK = examBook("jft-a2", 992, jft);
export const JFT_PARTS = jft.weeks;

// ---------- 会話 N5 (docs/248). Tanda #w5-1 sampai #w5-40 TERCETAK sebagai QR di bukunya, jangan diubah. ----------
/** Kerangkanya hanya berisi pertemuan yang sudah selesai ditulis. Tanda pertemuan yang belum ada membuka penjelasan bukunya. */
function conversationBook(level: 5, slug: BookSlug, questions: number, { weeks, lessons }: typeof w5): GrammarBook {
  const prefix = `w${level}` as const;
  const groups = weeks.map((w): Group => ({ key: `w${w.n}`, sections: lessons.filter((l) => l.w === w.n).map((l): Section => ({ id: `${prefix}-${l.n}`, kind: "lesson", n: l.n, title: l.t })) }));
  return {
    slug, level, prefix, weeks, groups,
    kind: "conversation",
    volumes: [1],
    lessons: lessons.map((l) => ({ n: l.n, w: l.w, m: l.n, k: l.k, p: l.t, t: "" })),
    name: `会話 N${level}`,
    home: `#kaiwa-n${level}`,
    first: `${prefix}-1`,
    contents: `${prefix}-1`,
    sections: groups.flatMap((g) => g.sections),
    last: `manabi.curriculum.last.${prefix}`,
    facts: { patterns: lessons.length, weeks: lessons.length * 4, questions, volumes: 1 },
  };
}
export const CONVERSATION_BOOKS = [conversationBook(5, "kaiwa-n5", 12, w5)];
/** Buku percakapan untuk satu level, kosong = level itu belum punya buku. */
export const conversationBookOf = (level: number) => CONVERSATION_BOOKS.find((b) => b.level === level);
const VOLUME_BOOKS = [...GRAMMAR_BOOKS, ...READING_BOOKS, JFT_BOOK, ...CONVERSATION_BOOKS];

export const BOOKS: Book[] = [INTRO, ...VOLUME_BOOKS];
/** Buku yang dimaksud tanda # di alamat: tanda buku tata bahasa berawalan n4- atau berakhiran -n4, begitu juga n3, n2, dan n1. */
export const bookOfHash = (hash: string): Book => VOLUME_BOOKS.find((b) => hash === b.home || hash.startsWith(`#${b.prefix}-`) || hash.endsWith(`-${b.prefix}`)) ?? INTRO;
const BY_ID = new Map(BOOKS.flatMap((b) => b.sections).map((s) => [s.id, s]));

/** Bagian dari tanda # di alamat. latihan-16 ada di dalam hari-16, ref-12 di dalam daftar pustaka. */
export function sectionOf(hash: string, anchors: Record<string, string> = {}): Section | null {
  const id = decodeURIComponent(hash.replace(/^#/, ""));
  const inside = /^latihan-(\d+)$/.exec(id);
  return BY_ID.get(id) ?? BY_ID.get(anchors[id] ?? (inside ? `hari-${inside[1]}` : /^ref-\d+$/.test(id) ? "pustaka" : "")) ?? null;
}
