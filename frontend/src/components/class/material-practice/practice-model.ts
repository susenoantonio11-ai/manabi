/**
 * Latihan per materi di tab Latihan Smart Classroom (docs/128): bentuk data dan hitungannya. Satu materi (pola, pertemuan kanji,
 * set kosakata, bacaan, percakapan, huruf) punya beberapa jenis latihan. "server" = soal Question Bank yang dikumpulkan server,
 * "local" = soal yang dibuat di perangkat dari isi pelajaran, "panel" = latihan yang punya layarnya sendiri (Baca cepat).
 */
import type { ReactNode } from "react";
import { z } from "zod";

export const SOURCES = ["all", "new", "wrong"] as const;
export type Source = (typeof SOURCES)[number];
export const EXAMS = ["jlpt", "jft"] as const;
export type Exam = (typeof EXAMS)[number];
export type Mix = Record<string, number>;
export type FormInfo = { key: string; name: string; note: string };
/** Persediaan satu bentuk soal: semua, belum pernah dikerjakan, dan terakhir salah. */
export type Stock = Record<Source, number>;

/** Suara satu soal. key berbeda untuk setiap tombol. */
export type Sound = { on: boolean; toggle: () => void; stop: () => void };

export type LocalItem = {
  /** Tetap sama di setiap latihan, untuk catatan "belum pernah" dan "pernah salah". */
  id: string;
  form: string;
  /** Kanji, kata, atau huruf materi ini, sama dengan nilai di chips. */
  chip?: string;
  ask: string;
  /** Teks Jepang di soal boleh memuat cara baca: 学{がく}せい (lib/ruby-text.ts). */
  passage?: string;
  /** Yang ditanyakan. big = satu kata atau huruf besar. */
  stem?: string;
  /** Arti kecil di bawah pertanyaannya. */
  stemSub?: string;
  big?: boolean;
  /** Gambar di atas pilihannya, misalnya adegan atau gambar bernomor (docs/248). */
  picture?: ReactNode;
  options?: string[];
  /** Arti kecil di bawah tiap pilihan. */
  optionSub?: string[];
  answer?: number;
  /** Pilihannya bahasa Jepang. */
  optionsJa?: boolean;
  /** Urutan pilihannya ikut suara, jadi tidak diacak. */
  fixed?: boolean;
  /** Alasan tiap pilihan. */
  notes?: (string | null)[];
  /** Kalimat atau kata utuh yang tampil setelah menjawab, bacaannya, artinya, dan alasannya. */
  full?: string;
  reading?: string;
  meaning?: ReactNode;
  why?: ReactNode;
  /** Suara yang harus didengar sebelum menjawab (id suara), dan suara setelah menjawab bila bukan suara perangkat. */
  listen?: string;
  after?: string;
  /** Soal yang tidak berupa pilihan (menulis, menyusun, mengetik angka). done dipanggil sekali. */
  custom?: (p: { done: (right: boolean) => void; answered: boolean }) => ReactNode;
  /** Kartu: depan dan belakang. */
  front?: ReactNode;
  back?: ReactNode;
};

export type ServerScope = {
  kind: "grammar" | "kanji" | "vocabulary" | "reading" | "listening";
  grammar_id?: string;
  keys?: string[];
  lines?: string[];
  question_ids?: string[];
};

/** Satu materi seperti yang dikirim ke server. */
export type PracticeScope = ServerScope & { material: string; exam?: Exam };

type ModeBase = {
  id: string;
  testId: string;
  name: string;
  /** Kira-kira detik per soal, untuk perkiraan waktu. */
  seconds: number;
  /** Keterangan di bawah jumlah soal, misalnya "Pengecohnya dari kanji lain". */
  note?: string;
  /** Kartu atau latihan lain di luar materi ini, dibuka lewat satu tombol. */
  more?: { label: string; open: boolean; onOpen: (open: boolean) => void; node: ReactNode };
};
export type ServerMode = ModeBase & { kind: "server"; scope: ServerScope; forms: FormInfo[]; exam?: Exam };
/** Soal ujian materi ini. Tampil sebagai dua menu, Soal JLPT dan Soal JFT, dan isinya mengikuti program siswa. */
export type ExamMode = { kind: "exam"; testId: string; seconds: number; scope: ServerScope; forms: FormInfo[] };
export type LocalMode = ModeBase & {
  kind: "local";
  unit?: "card";
  forms: FormInfo[];
  /** null = masih dimuat. */
  items: LocalItem[] | null;
  empty?: string;
  onAnswer?: (item: LocalItem, right: boolean) => void;
  onFinish?: (right: number, total: number) => void;
};
export type PanelMode = ModeBase & { kind: "panel"; about: string; node: ReactNode };
export type PracticeMode = ServerMode | LocalMode | PanelMode;

const stock = z.object({ key: z.string(), all: z.number(), new: z.number(), wrong: z.number() });
export const overviewSchema = z.object({
  forms: z.array(stock),
  origins: z.array(z.object({ key: z.enum(["answer", "text"]), count: z.number(), sample: z.object({ before: z.string(), hit: z.string(), after: z.string() }).nullable() })),
  open: z.object({ session_id: z.string(), answered: z.number(), total: z.number() }).nullable(),
});
export type Overview = z.infer<typeof overviewSchema>;
export const examsSchema = z.array(z.enum(EXAMS));
export const scoresSchema = z.array(z.object({ material: z.string(), correct: z.number(), total: z.number(), at: z.string() }));

export const MAX_ITEMS = 100;
export const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const totalOf = (mix: Mix) => sum(Object.values(mix));

/** Bagi n soal ke tiap bentuk sebanding dengan persediaannya, sisanya ke pecahan terbesar. */
export function share(n: number, stock: Mix): Mix {
  const keys = Object.keys(stock);
  const total = totalOf(stock);
  if (!total) return Object.fromEntries(keys.map((k) => [k, 0]));
  const count = Math.min(n, total);
  const raw = keys.map((k) => (stock[k] * count) / total);
  const out = raw.map(Math.floor);
  raw
    .map((x, i) => ({ i, rest: x - out[i] }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, count - sum(out))
    .forEach(({ i }) => out[i]++);
  return Object.fromEntries(keys.map((k, i) => [k, out[i]]));
}

/** Selang-seling supaya bentuk soalnya tercampur dari awal sampai akhir, sama dengan susunan di server. */
export function interleave<T>(groups: T[][]): T[] {
  return groups
    .flatMap((g, n) => g.map((item, i) => ({ item, at: (i + 0.5) / g.length, n })))
    .sort((a, b) => a.at - b.at || a.n - b.n)
    .map((x) => x.item);
}

export function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Pilihan diacak setiap latihan dimulai, alasannya ikut pindah. */
export function withShuffledOptions(item: LocalItem): LocalItem {
  if (!item.options || item.fixed) return item;
  const order = shuffled(item.options.map((_, i) => i));
  return { ...item, options: order.map((i) => item.options![i]), optionSub: item.optionSub && order.map((i) => item.optionSub![i]), notes: item.notes && order.map((i) => item.notes![i]), answer: order.indexOf(item.answer!) };
}
