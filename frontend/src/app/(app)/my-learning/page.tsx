import type { Metadata } from "next";
import { MyLearningPage } from "@/components/my-learning/my-learning-page";

export const metadata: Metadata = { title: "My Learning" };

/** Rapor, absensi, program, sertifikat, dan analisis belajar siswa (docs/136). */
export default function Page() {
  return <MyLearningPage />;
}
