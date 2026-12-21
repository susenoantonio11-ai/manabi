import type { Metadata } from "next";
import { Suspense } from "react";
import { JlptHub } from "@/components/course/jlpt-hub";
import { Skeleton } from "@/components/ui/skeleton";
import { COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";

export const metadata: Metadata = { title: `${COURSE_LABEL_JLPT} · ${COURSE_LABEL_JLPT_JA}` };

export default function JlptPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <JlptHub />
    </Suspense>
  );
}
