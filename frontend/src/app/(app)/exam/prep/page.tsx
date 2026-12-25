import type { Metadata } from "next";
import { Suspense } from "react";
import { PrepPage } from "@/components/exam-prep/prep-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Persiapan ujian" };

/** Persiapan ujian per kategori: semua soal, analisis, dan pembahasan (docs/129). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PrepPage />
    </Suspense>
  );
}
