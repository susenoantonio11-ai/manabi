/**
 * Tipe bersama Smart Classroom (docs/121): data pelajaran yang dikirim halaman kelas ke papan, dan konteks ruang belajar
 * yang dipakai papan interaktif, Chat, dan Kamus.
 */
import { createContext, type ReactNode } from "react";
import type { PatternTip } from "@/lib/explainers";

export type VirtualToken = { s: string; r?: string | null };
export type VirtualExample = { ja: string; tokens?: VirtualToken[]; tr: string };
/** Isi papan dari data pelajaran nyata. */
export type VirtualBoard = {
  heading: string;
  reading?: string | null;
  meaning: string;
  /** Rumus pola, bagiannya dipisah tanda "+" (Grammar). */
  formation?: string | null;
  /** Penjelasan singkat dalam bahasa siswa. */
  note?: string | null;
  examples: VirtualExample[];
  /** コツ yang sudah disetujui, diisi ClassShell untuk semua kelas (docs/153). */
  tip?: PatternTip | null;
};
export type VirtualLesson = {
  /** Kata kana di pelajaran ini dan arti Inggrisnya, supaya Kamus tidak salah pilih kata yang bunyinya sama. */
  words?: Record<string, string>;
  /** Judul singkat pelajaran, mis. "Grammar N5: ～たい". */
  title: string;
  board: VirtualBoard | null;
  /** Tujuan pembelajaran dari data pelajaran (bukan contoh mockup). */
  objectives: string[];
  /** Konteks singkat untuk AI tutor. */
  context: string;
  /** Pertanyaan tombol "Sensei, jelaskan". Kosong = kalimat umum untuk pola atau teks papan. */
  explainPrompt?: string;
  /** Papan interaktif khusus kelas ini (mis. Kanji, docs/71), tampil pertama di langkah 形. Suara hanya saat siswa menekan tombol. */
  live?: { label: string; node: ReactNode };
  /** Pelajaran selesai lewat "Simpan dan selesai": halaman kelas mencatatnya di progres modul. */
  onFinish?: () => void;
};

/** Suara ruang kelas untuk papan interaktif (lesson.live). */
export const BoardSoundContext = createContext<{ canSpeak: boolean; speak: (text: string) => void }>({ canSpeak: false, speak: () => undefined });

/** Lima langkah satu pelajaran, urutannya tetap. Nilainya sama dengan backend (endpoints/class_tools.py). */
export const STEPS = ["goal", "form", "scene", "try", "close"] as const;
export type Step = (typeof STEPS)[number];
export const STEP_JA: Record<Step, string> = { goal: "めあて", form: "形", scene: "場面", try: "練習", close: "まとめ" };

/** Dipakai SenseiChat di dalam ruang belajar: tanya soal papan, mikrofon, dan "Tulis di papan". null = di luar ruang. */
export type ClassroomChat = {
  /** Judul pelajaran di kepala chat. */
  about: string | null;
  /** Pertanyaan siap pakai tentang isi papan. */
  explain: string | null;
  /** Isi papan untuk "Sensei bertanya" (docs/154). null = pelajaran ini tidak punya papan. */
  board: string | null;
  /** Bahasa mikrofon pilihan siswa. null = sama dengan bahasa jawaban. */
  micLang: string | null;
  /** Jawaban atas pertanyaan lewat mikrofon dibacakan suara server. lang = bahasa jawaban yang dipilih siswa. */
  say: (text: string, lang: string) => Promise<"spoken" | "off" | "noLang">;
  onMic: () => void;
  toBoard: (text: string) => void;
  written: string[];
};
export const ClassroomChatContext = createContext<ClassroomChat | null>(null);

/** Dipakai latihan per materi (docs/128): nama siswa di kertas latihan, dan tombol yang membuka alat Chat. */
export const ClassPracticeContext = createContext<{ name: string; askSensei: (() => void) | null }>({ name: "", askSensei: null });

const DIGITS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const kanjiNumber = (n: number) => `${n >= 20 ? DIGITS[Math.floor(n / 10)] : ""}${n >= 10 ? "十" : ""}${DIGITS[n % 10]}`;
/** Tanggal di pinggir papan, mis. 十二月二十五日 金曜日. */
export const boardDate = (d: Date) => `${kanjiNumber(d.getMonth() + 1)}月${kanjiNumber(d.getDate())}日 ${"日月火水木金土"[d.getDay()]}曜日`;

const PLACES = /\s*[（(]([^（()）]*)[)）]/g;
/** Kurung yang bagian dari bentuknya, mis. 以上（は）, （ら）れる, （や［名詞］）: hanya kana, boleh dengan kotak ［…］. */
const IN_FORM = /^([+＋]?)((?:[ぁ-んァ-ヶー・、～〜]|［[^］]*］)+)$/;
/** Penjelasan pola: satu baris per bagian ("Tempatnya: …", "Rasanya: …"). */
export const noteLines = (note: string) => note.split("\n").map((x) => x.trim()).filter(Boolean);
/** Rumus dari buku menyebut jenis katanya di depan, mis. "動詞: bentuk biasa + んです い形容詞: …". Setiap jenis kata satu baris. */
const WORD_TYPE = "動詞|[いイなナ]?形容詞|名詞|文";
const TYPE_START = new RegExp(`[\\s/／、,;；]+(?=(?:${WORD_TYPE})\\s*[:：])`, "g");
/** "動詞: bentuk biasa" = jenis kata dan isi kotaknya. */
export function wordType(part: string): { type: string | null; text: string } {
  const m = new RegExp(`^(${WORD_TYPE})\\s*[:：]\\s*(.*)$`).exec(part);
  return m ? { type: m[1], text: m[2] } : { type: null, text: part };
}

/**
 * Rumus menjadi baris kotak: "N + にほかならない / 普通形 + にほかならない" = dua baris. Garis miring tanpa "+" di kirinya adalah
 * pilihan di dalam kotak yang sama. Keterangan dalam kurung dipindah ke bawah, kecuali kurung yang bagian dari bentuknya.
 */
export function formulaRows(formation: string): { rows: string[][]; notes: string[] } {
  const rows: string[][] = [];
  const notes: string[] = [];
  for (const line of formation.replace(TYPE_START, "\n").split("\n").filter((x) => x.trim())) {
    let open = "";
    for (const part of line.split(/\s+\/\s+/)) {
      open = open ? `${open} / ${part}` : part;
      if (!/[+＋]/.test(part)) continue;
      rows.push(split(open));
      open = "";
    }
    if (open) rows.push(split(open));
  }
  return { rows, notes: [...new Set(notes)] };
  function split(row: string) {
    const clean = row.replace(PLACES, (_, inner: string) => {
      const kept = IN_FORM.exec(inner.trim());
      // （ます） berarti ます dilepas, jadi tetap keterangan
      if (kept && kept[2] !== "ます") return `${kept[1]}（${kept[2]}）`;
      notes.push(inner.trim());
      return "";
    });
    return clean.split(/\s*[+＋]\s*/).map((x) => x.trim()).filter(Boolean);
  }
}
