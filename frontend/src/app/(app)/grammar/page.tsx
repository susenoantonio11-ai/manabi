import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarHub } from "@/components/grammar/grammar-hub";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Grammar" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <GrammarHub />
    </Suspense>
  );
}
