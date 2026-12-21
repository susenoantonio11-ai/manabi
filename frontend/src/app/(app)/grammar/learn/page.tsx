import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarLearnClass } from "@/components/grammar/grammar-learn-class";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Grammar Learning" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <GrammarLearnClass />
    </Suspense>
  );
}
