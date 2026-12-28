import { LegacyQuestionRedirect } from "@/components/questions/legacy-question-redirect";

// Question bank lama sudah dihapus: tautan lama dialihkan ke Tambah Materi, halaman soal akun official, atau tampilan soal learner.
export default function Page() {
  return <LegacyQuestionRedirect target="detail" />;
}
