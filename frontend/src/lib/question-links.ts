/**
 * Alamat soal. Halaman daftar Question Bank dihapus (docs/179), soalnya sendiri tetap di bank soal yang sama.
 * - Semua materi di Tambah Materi: persediaan soal, laporan siswa, materi, dan kuis (admin).
 * - Satu soal dibuka dan diubah admin di /resources/question-bank/questions/[id].
 * - Learner membuka soal (review sesi, bookmark, analitik) di /practice/questions/[id], baca-saja.
 */
export const MATERIALS_DESK = "/course/add-material?section=all";
export const QUIZ_DESK = "/course/add-material?section=quiz";
const ADMIN_QUESTION = "/resources/question-bank/questions/";

export function adminQuestionPath(id: string, suffix: "" | "/edit" = ""): string {
  return `${ADMIN_QUESTION}${id}${suffix}`;
}

export function learnerQuestionPath(id: string): string {
  return `/practice/questions/${id}`;
}

/** Konteks admin = halaman satu soal untuk akun official. */
export function isAdminQuestionContext(pathname: string | null | undefined): boolean {
  return !!pathname && pathname.startsWith(ADMIN_QUESTION);
}
