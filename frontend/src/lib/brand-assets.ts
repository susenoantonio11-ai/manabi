/**
 * Aset resmi identitas MANABI. Satu sumber untuk semua halaman: jangan menulis path aset maskot
 * langsung di komponen, impor dari sini.
 *
 * Manabi Sensei (ikon resmi sejak 2026-12-20, kit MANABI_Why_MANABI_Refresh, salinan di
 * docs/design/why-manabi-refresh): robot berkimono yang memegang buku MANABI dengan kedua tangan
 * dan mengangkat telunjuk. Menggantikan ilustrasi lama /portal/manabi-sensei-robot.webp.
 * - full: figur utuh, latar transparan (kartu Why MANABI, drawer Chat kelas).
 * - icon: potongan persegi kepala + buku (avatar kecil, tombol Chat, ikon alat kelas).
 */
export const MANABI_SENSEI = {
  full: "/brand/manabi-sensei-holding-book.webp",
  fullWidth: 309,
  fullHeight: 455,
  icon: "/brand/manabi-sensei-holding-book-icon.webp",
  iconSize: 192,
} as const;

/**
 * Avatar guru live マナビ先生 untuk ruang kelas Smart Classroom (gambar user "Live Virtual Teacher Greeting", 2026-12-21,
 * salinan acuan di docs/design/ai-virtual-class). Atas permintaan user 2026-12-21 tangan yang menyapa dihilangkan:
 * aset = bingkai potret kiri (x 0-940 dari 1448) yang memuat wajah, kimono, LIVE dan name tag tanpa tangan.
 * srcset native + setengah, tidak pernah lebih lebar dari setengah piksel aslinya. Jangan digambar ulang.
 */
export const MANABI_SENSEI_LIVE = {
  src: "/brand/manabi-sensei-live.webp",
  half: "/brand/manabi-sensei-live-470.webp",
  width: 940,
  height: 1086,
} as const;

/** Nama fitur kelas virtual di semua halaman kelas (user 2026-12-22, dulu "AI Virtual Classroom"). Sama di semua bahasa. */
export const SMART_CLASSROOM = "Smart Classroom";
