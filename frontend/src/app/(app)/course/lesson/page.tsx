import type { Metadata } from "next";
import { Suspense } from "react";
import { SenseiLessonClass } from "@/components/lesson/sensei-lesson-class";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Materi Sensei" };

/** Kelas untuk materi yang ditulis guru di Add Material (docs/81): ?program=&type=&lesson=<kunci materi>. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SenseiLessonClass />
    </Suspense>
  );
}
