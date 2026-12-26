import type { Card } from "@/lib/cards";
import type { Clip } from "@/lib/clips";
import type { Token } from "@/lib/ruby";
import type { Lesson as Reading } from "@/lib/texts";

export type Form = {
  /** Tulisan di tombol pemilih. */
  chip: string;
  /** Huruf atau kanji yang goresannya diputar di papan. */
  draw?: string;
  big?: string;
  ruby?: Token[];
  /** Cara baca atau rumus. */
  read?: string;
  mean?: string;
  note?: string;
  example?: { ja: string; read: string; mean: string; clip?: Clip | null };
  clip?: Clip | null;
};
export type SceneLine = { who?: string; ja: string; ruby?: Token[]; mean: string; clip?: Clip | null };
export type Question = {
  ask: string;
  stem?: string;
  /** Bacaan panjang, di ruang soal punya tombolnya sendiri. */
  passage?: string;
  /** Terjemahan kecil di bawah soalnya. */
  stemSub?: string;
  listen?: Clip[];
  options: string[];
  /** Arti di bawah pilihan. */
  sub?: string[];
  answer: number;
  /** Yang ditulis setelah dijawab: tulisan dan artinya. */
  full: string;
  meaning: string;
  why?: string;
};
export type StepId = "goal" | "form" | "scene" | "try" | "close";
export const STEP: Record<StepId, readonly [id: string, en: string, ja: string]> = { goal: ["Tujuan", "Goal", "めあて"], form: ["Bentuk", "Form", "形"], scene: ["Situasi", "Scene", "場面"], try: ["Coba", "Try", "練習"], close: ["Rangkum", "Wrap up", "まとめ"] };
export type Lesson = {
  title: string;
  sub: string;
  goal: { head: string; big: string; note?: string };
  forms: Form[];
  formHead: string;
  scene: SceneLine[];
  sceneHead: string;
  /** Gambar toko sushi hanya untuk pelajaran yang memang mengucapkannya. */
  shop?: boolean;
  quiz: Question[];
  items: { ja: string; read?: string; mean: string }[];
  cards: Card[];
  /** Alamat pelajaran yang sama di web. */
  href: string;
  /** Halaman catatan di web: arti, bentuk, contoh. */
  note: { meaning: string; form: string; example: string; example_tr: string };
  activity: "class" | "listening";
  /** Memakai isi pihak lain atau suara mesin: tautan sumber tampil. */
  sources: "all" | "voice";
  credit?: string;
  /** Bacaan kelas Reading: langkah Bentuk memakai lima papan bacaan. */
  reading?: Reading;
};
export type Built = { lesson: Lesson } | { lesson: null; why: string };
export type Minutes = 10 | 25 | 45;
/** Banyaknya soal dan kalimat menurut waktu yang dipilih. */
export const SIZE: Record<Minutes, { quiz: number; scene: number }> = { 10: { quiz: 5, scene: 2 }, 25: { quiz: 10, scene: 6 }, 45: { quiz: 20, scene: 20 } };
export const stepsOf = (l: Lesson): StepId[] => ["goal", ...(l.forms.length ? (["form"] as const) : []), ...(l.scene.length ? (["scene"] as const) : []), ...(l.quiz.length ? (["try"] as const) : []), "close"];
