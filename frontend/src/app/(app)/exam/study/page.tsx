import type { Metadata } from "next";
import { Suspense } from "react";
import { StudyRoom } from "@/components/study-room/study-room";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Ruang Belajar" };

/** Ruang Belajar 自習室: soal persiapan ujian dengan bantuan (docs/127). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <StudyRoom />
    </Suspense>
  );
}
