import type { Metadata } from "next";
import { MyLearningPage } from "@/components/my-learning/my-learning-page";

export const metadata: Metadata = { title: "My Learning" };

/** Jalan pintas belajar, catatan, absensi, dan panel sertifikat siswa (docs/136, docs/187). */
export default function Page() {
  return <MyLearningPage />;
}
