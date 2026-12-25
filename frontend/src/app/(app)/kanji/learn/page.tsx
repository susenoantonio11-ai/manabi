import type { Metadata } from "next";
import { Suspense } from "react";
import { KanjiLearnClass } from "@/components/kanji/kanji-learn-class";
import { KANJI_MASTER_CLASS } from "@/lib/brand-assets";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: KANJI_MASTER_CLASS };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <KanjiLearnClass />
    </Suspense>
  );
}
