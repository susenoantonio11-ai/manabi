import type { AuthLocale } from "@/lib/i18n/auth-i18n";

/** Teks ruang kelas untuk pengunjung (docs/166). */
export type GuestText = {
  sample: string;
  locked: string;
  note: string;
  lessonTitle: string;
  lessonBody: string;
  /** {x} = nama tab. */
  tabTitle: string;
  tabBody: string;
  openSample: string;
  register: string;
  program: string;
  already: string;
  login: string;
  finish: string;
  finished: string;
};

export const GUEST_TEXT: Record<AuthLocale, GuestText> = {
  id: {
    sample: "Contoh",
    locked: "Khusus siswa",
    note: "Materi bertanda Contoh terbuka untuk semua orang. Materi lainnya untuk siswa MANABI.",
    lessonTitle: "Materi ini untuk siswa MANABI",
    lessonBody: "Kamu bisa mencoba dua materi pertama di setiap level. Materi berikutnya terbuka setelah kamu mendaftar dan memilih program.",
    tabTitle: "{x} untuk siswa MANABI",
    tabBody: "Smartboard dan Pembahasan di materi contoh bisa kamu buka sekarang. Bagian ini terbuka setelah kamu mendaftar dan memilih program.",
    openSample: "Buka materi contoh",
    register: "Daftar",
    program: "Pilih program",
    already: "Sudah jadi siswa?",
    login: "Masuk",
    finish: "Selesai",
    finished: "Selesai! Catatanmu tersimpan setelah kamu menjadi siswa.",
  },
  en: {
    sample: "Sample",
    locked: "Students only",
    note: "Lessons marked Sample are open to everyone. The others are for MANABI students.",
    lessonTitle: "This lesson is for MANABI students",
    lessonBody: "You can try the first two lessons of every level. The next ones open after you register and choose a program.",
    tabTitle: "{x} is for MANABI students",
    tabBody: "You can open the Smartboard and the Explanation of the sample lessons now. This part opens after you register and choose a program.",
    openSample: "Open a sample lesson",
    register: "Register",
    program: "Choose a program",
    already: "Already a student?",
    login: "Log in",
    finish: "Finish",
    finished: "Done! Your notes are saved once you are a student.",
  },
  ja: {
    sample: "体験",
    locked: "受講生のみ",
    note: "「体験」の教材はどなたでも見られます。ほかの教材は MANABI の受講生用です。",
    lessonTitle: "この教材は MANABI の受講生用です",
    lessonBody: "各レベルの最初の二つの教材を体験できます。続きは、登録してプログラムを選ぶと開きます。",
    tabTitle: "「{x}」は MANABI の受講生用です",
    tabBody: "体験教材のスマートボードと解説は今すぐ見られます。ここは、登録してプログラムを選ぶと開きます。",
    openSample: "体験教材を開く",
    register: "登録する",
    program: "プログラムを選ぶ",
    already: "受講生の方は",
    login: "ログイン",
    finish: "終わる",
    finished: "お疲れさまでした！受講生になるとノートが保存されます。",
  },
};
