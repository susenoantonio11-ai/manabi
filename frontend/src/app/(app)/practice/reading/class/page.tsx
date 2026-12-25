import type { Metadata } from "next";
import { Suspense } from "react";
import { ReadingLearnClass } from "@/components/reading/reading-learn-class";
import { Skeleton } from "@/components/ui/skeleton";
import { READING_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `Smart Classroom · ${READING_MASTER_CLASS}` };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ReadingLearnClass />
    </Suspense>
  );
}
