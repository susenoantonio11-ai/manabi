import type { Metadata } from "next";
import { Suspense } from "react";
import { ExamSetup } from "@/components/exam/setup/exam-setup";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Atur ujianmu" };

/** Menu pengaturan yang sama untuk Persiapan, simulasi, ujian kelas, dan kuis (docs/130). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ExamSetup />
    </Suspense>
  );
}
