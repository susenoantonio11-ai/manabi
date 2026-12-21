import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarPracticeClass } from "@/components/grammar/grammar-practice-class";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Grammar Practice" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <GrammarPracticeClass />
    </Suspense>
  );
}
