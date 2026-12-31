/** Teks halaman pintu Smart Classroom (docs/225). Baris kedua di layar: bahasa Jepang, atau Inggris bila situsnya berbahasa Jepang. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

const JA = {
  features: ["ビデオ授業", "教材・資料", "ディスカッション", "練習・演習", "ノート"],
  pick: "クラス・プログラムを選択",
  gains: ["双方向で学ぶ", "AI先生のサポート", "練習と成長の可視化"],
  seat: "窓ぎわの席が、まだ空いています。",
};

const en = {
  welcome: "Welcome to MANABI Smart Classroom",
  features: ["Video Class", "Material", "Discussion", "Practice", "Notes"],
  pick: "Select Class / Program",
  enter: "Enter Smart Classroom",
  gains: ["Interactive Learning", "Guided by AI Sensei", "Practice & Progress"],
  seat: ["The seat by", "the window", "is still free."],
  seatLead: "Come in, sit down, and start your first lesson.",
  first: "Start your first lesson",
  sub: JA,
};
export type SmartDoorText = typeof en;

const id: SmartDoorText = {
  welcome: "Selamat datang di MANABI Smart Classroom",
  features: ["Kelas Video", "Materi", "Diskusi", "Latihan", "Catatan"],
  pick: "Pilih kelas / program",
  enter: "Masuk Smart Classroom",
  gains: ["Belajar interaktif", "Dibimbing AI Sensei", "Latihan & progres"],
  seat: ["Bangku dekat", "jendela masih", "kosong."],
  seatLead: "Masuk, duduk, dan mulai pelajaran pertamamu.",
  first: "Mulai pelajaran pertama",
  sub: JA,
};

const ja: SmartDoorText = {
  ...JA,
  welcome: en.welcome,
  enter: "スマート教室に入る",
  seat: ["窓ぎわの席が、", "まだ空いています。"],
  seatLead: "教室に入って、席に着いて、最初の授業を始めましょう。",
  first: "最初の授業を始める",
  sub: { features: en.features, pick: en.pick, gains: en.gains, seat: en.seat.join(" ") },
};

export const SMART_DOOR_TEXT: Record<AuthLocale, SmartDoorText> = { id, en, ja };
