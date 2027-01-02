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
} as const;

/**
 * Figur マナビ先生 untuk papan Explainer di Smart Classroom (gambar user "Professional Presenter with Headset",
 * 2026-12-22, menggantikan avatar kimono lama). Sumber dan cara membuat aset: docs/design/sensei-presenter.
 * `mouth` = petak mulut (piksel gambar native) berisi beberapa bingkai bertumpuk, dari tertutup sampai terbuka.
 */
/** Foto マナビ先生 saat berada di sambungan telepon latihan bicara (foto user 2027-01-02, docs/249). Diam, tidak digerakkan. */
export const MANABI_SENSEI_CALL = { src: "/brand/manabi-sensei-call.webp", half: "/brand/manabi-sensei-call-260.webp", width: 520, height: 535 } as const;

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
/** Kanji dan kosakata satu program dengan satu halaman (user 2027-01-01 22:49 WIB "gabung", docs/244). Dua nama di bawahnya menyebut jalurnya di ruang kelas. */
export const KANJI_VOCABULARY_CLASS = "Kanji & Vocabulary Master Class";
export const KANJI_TRACK = "Kanji & Vocabulary · Kanji";
export const VOCABULARY_TRACK = "Kanji & Vocabulary · Vocabulary";
/** Nama program Grammar (user 2026-12-25, docs/113). Label menu "Grammar" di header tidak berubah. */
export const GRAMMAR_MASTER_CLASS = "Grammar Master Class";
/** Nama program mendengar (/practice/choukai), dulu "Choukai Master Class", diganti user 2026-12-26 (docs/138). */
export const DAILY_CONVERSATION_CLASS = "Daily Conversation Class";
export const READING_MASTER_CLASS = "Reading Master Class";

/** Video panduan di dashboard kelas (docs/69): rekaman layar asli, dibuat ulang lewat e2e/record-classroom-guide.mjs. */
export const SMART_CLASSROOM_GUIDE = { src: "/classroom/guide.mp4", poster: "/classroom/guide-poster.webp", seconds: 58 };
