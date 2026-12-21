import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoukaiHub } from "@/components/choukai/choukai-hub";

export const metadata: Metadata = { title: "Choukai" };

/** Choukai Hub (docs/53): dua cabang Choukai Learning dan Choukai Practice. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChoukaiHub />
    </Suspense>
  );
}
