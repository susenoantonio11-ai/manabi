import type { Metadata } from "next";
import { Suspense } from "react";
import { ExamRoom } from "@/components/exam/exam-room";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Smart Exam Room" };

/** Exam Simulation: halaman utama ujian (docs/71). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ExamRoom />
    </Suspense>
  );
}
