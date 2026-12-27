/**
 * Aset resmi identitas MANABI. Satu sumber untuk semua halaman: jangan menulis path aset maskot
 * langsung di komponen, impor dari sini.
 *
 * Ikon Manabi Sensei di tombol Chat dan avatar kecil = foto Sensei yang sama dengan di bagian bawah halaman (user 2026-12-25,
 * docs/120). Ikon robot berkimono dihapus dari semua halaman, jangan dikembalikan.
 */
export const MANABI_SENSEI = {
  icon: "/home/sensei.webp",
  iconSize: 320,
  /** Foto ikon yang sama, diperbesar 3 kali dan tanpa latar, untuk bagian atas halaman Smart Classroom (docs/162). */
  large: "/home/sensei-besar.webp",
  half: "/home/sensei-besar-480.webp",
} as const;

/**
 * Figur マナビ先生 untuk papan Explainer di Smart Classroom (gambar user "Professional Presenter with Headset",
 * 2026-12-22, menggantikan avatar kimono lama). Sumber dan cara membuat aset: docs/design/sensei-presenter.
 * `mouth` = petak mulut (piksel gambar native) berisi beberapa bingkai bertumpuk, dari tertutup sampai terbuka.
 */
export const MANABI_SENSEI_PRESENTER = {
  src: "/brand/manabi-sensei-presenter-v2.webp",
  half: "/brand/manabi-sensei-presenter-v2-597.webp",
  width: 1194,
  height: 1220,
  halfWidth: 597,
  mouth: { src: "/brand/manabi-sensei-presenter-v2-mouth.webp", x: 500, y: 403, width: 160, height: 156, frames: 7 },
} as const;

/**
 * Bahu dan lengan luar jas dari gambar yang sama, dipasang di belakang video avatar yang bahunya terpotong tepi rekaman
 * (docs/66). ratio = lebar : tinggi figur video acuan, left/right = tinggi bahu di 10% dan 90% lebar video.
 * Dibuat ulang lewat docs/design/sensei-presenter/build_sleeves.py.
 */
export const MANABI_SENSEI_SLEEVES = { src: "/brand/manabi-sensei-sleeves.webp", ratio: 570 / 960, left: 515 / 960, right: 493 / 960 } as const;

/** Nama fitur kelas virtual di semua halaman kelas (user 2026-12-22, dulu "AI Virtual Classroom"). Sama di semua bahasa. */
export const SMART_CLASSROOM = "Smart Classroom";
/** Nama program Kanji (user 2026-12-25, docs/112). Label menu "Kanji" di header tidak berubah. */
export const KANJI_MASTER_CLASS = "Kanji Master Class";
/** Nama program Grammar (user 2026-12-25, docs/113). Label menu "Grammar" di header tidak berubah. */
export const GRAMMAR_MASTER_CLASS = "Grammar Master Class";
/** Nama program kosakata (docs/114, user 2026-12-25). Kelasnya tetap Smart Classroom. */
export const VOCABULARY_MASTER_CLASS = "Vocabulary Master Class";
/** Nama program mendengar (/practice/choukai), dulu "Choukai Master Class", diganti user 2026-12-26 (docs/138). */
export const DAILY_CONVERSATION_CLASS = "Daily Conversation Class";
export const READING_MASTER_CLASS = "Reading Master Class";

/** Video panduan di dashboard kelas (docs/69): rekaman layar asli, dibuat ulang lewat e2e/record-classroom-guide.mjs. */
export const SMART_CLASSROOM_GUIDE = { src: "/classroom/guide.mp4", poster: "/classroom/guide-poster.webp", seconds: 58 };
