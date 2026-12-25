/**
 * Label resmi program Course (aturan tetap user 2026-12-20, CLAUDE.md rule 24).
 * Untuk menghindari kesan produk resmi / pelanggaran hak merek, kata "JFT" dan "JLPT"
 * tidak boleh berdiri sendiri sebagai nama menu atau judul program. Selalu pakai label ini.
 * Route tetap /course/jft dan /course/jlpt.
 */
export const COURSE_LABEL_JFT = "Persiapan & Simulasi Ujian JFT";
export const COURSE_LABEL_JLPT = "Persiapan & Simulasi Ujian JLPT";
/** Baris bahasa Jepang di bawah nama program (kartu program dan banner), padanan label di atas. */
export const COURSE_LABEL_JFT_JA = "JFT 試験対策・模擬試験";
export const COURSE_LABEL_JLPT_JA = "JLPT 試験対策・模擬試験";

/** Daftar program di beranda. Pengganti halaman /course yang dihapus (user 2026-12-25, docs/118). */
export const PROGRAMS_HREF = "/#program";
/** Awal breadcrumb semua halaman program dan kelas. */
export const PROGRAM_CRUMB = { label: "Program", href: PROGRAMS_HREF };
