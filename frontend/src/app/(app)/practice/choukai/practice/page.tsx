import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoukaiPracticeClass } from "@/components/choukai/choukai-practice-class";

export const metadata: Metadata = { title: "Choukai Practice" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChoukaiPracticeClass />
    </Suspense>
  );
}
