import type { Metadata } from "next";
import { CurriculumPage } from "@/components/about/curriculum-page";

export const metadata: Metadata = {
  title: "Kurikulum",
  description: "Kurikulum MANABI Introduce to Japanese: 65 hari belajar, 36 pertemuan huruf, 228 kanji, dan empat gerbang penilaian.",
};

/** Alamat ini tercetak sebagai QR di buku kurikulum, jangan diubah (docs/138). */
export default function Page() {
  return <CurriculumPage />;
}
