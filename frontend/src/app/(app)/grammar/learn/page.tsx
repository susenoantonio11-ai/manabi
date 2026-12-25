import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarLearnClass } from "@/components/grammar/grammar-learn-class";
import { GRAMMAR_MASTER_CLASS } from "@/lib/brand-assets";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: GRAMMAR_MASTER_CLASS };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <GrammarLearnClass />
    </Suspense>
  );
}
