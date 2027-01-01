/** Teks kartu Persiapan (docs/126, docs/129) dalam tiga bahasa. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PrepAmount } from "@/lib/prep-links";

const id = {
  named: "Persiapan {x}",
  amount: "Banyaknya",
  amounts: { "10": "10 soal", "20": "20 soal", exam: "Seperti ujian", own: "Isi sendiri" } as Record<PrepAmount, string>,
  suggest: "Disarankan {x}, paling lemah di simulasi terakhirmu.",
  pick: "Pilih {x}",
  all: "Semua kelas",
  inExam: "Di ujian {n} soal",
  ready: "Soal siap",
  readyN: "{n} soal dari semua materi",
  readyShort: "{n} soal siap",
  notYet: "Belum ada",
  none: "Soal {x} untuk pilihan ini belum ada.",
  use: "Pakai {x} dulu",
  loadError: "Jumlah soal belum bisa dihitung. Coba muat ulang halaman ini.",
};
export type PrepText = typeof id;

const en: PrepText = {
  named: "{x} preparation",
  amount: "How many",
  amounts: { "10": "10", "20": "20", exam: "Like the exam", own: "Your number" },
  suggest: "{x} is suggested, your weakest part in the last simulation.",
  pick: "Choose {x}",
  all: "All classes",
  inExam: "{n} in the exam",
  ready: "Ready now",
  readyN: "{n} questions from all materials",
  readyShort: "{n} ready",
  notYet: "None yet",
  none: "There are no {x} questions for this choice yet.",
  use: "Use {x} for now",
  loadError: "The questions could not be counted. Try reloading this page.",
};

const ja: PrepText = {
  named: "{x} 対策",
  amount: "問題数",
  amounts: { "10": "10問", "20": "20問", exam: "試験と同じ", own: "自分で決める" },
  suggest: "おすすめは{x}です。前回の模擬試験で一番弱かった科目です。",
  pick: "{x}を選ぶ",
  all: "全科目",
  inExam: "試験では{n}問",
  ready: "用意できた問題",
  readyN: "全教材から{n}問",
  readyShort: "{n}問",
  notYet: "まだありません",
  none: "この組み合わせの{x}の問題はまだありません。",
  use: "先に{x}を使う",
  loadError: "問題数を数えられませんでした。ページを再読み込みしてください。",
};

export const PREP_TEXT: Record<AuthLocale, PrepText> = { id, en, ja };
