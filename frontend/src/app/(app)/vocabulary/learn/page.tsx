import type { Metadata } from "next";
import { Suspense } from "react";
import { VocabLearnClass } from "@/components/vocab/vocab-learn-class";
import { VOCABULARY_TRACK } from "@/lib/brand-assets";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: VOCABULARY_TRACK };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <VocabLearnClass />
    </Suspense>
  );
}
