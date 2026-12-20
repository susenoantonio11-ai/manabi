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
