import type { Metadata } from "next";
import { Suspense } from "react";
import { PracticeCenter } from "@/components/practice/practice-center";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Exam Center" };

/** Exam Center: latihan mode Ujian. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PracticeCenter />
    </Suspense>
  );
}
