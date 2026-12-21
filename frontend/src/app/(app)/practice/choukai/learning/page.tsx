import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoukaiLearningCenter } from "@/components/choukai/choukai-learning-center";

export const metadata: Metadata = { title: "Choukai Learning" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChoukaiLearningCenter />
    </Suspense>
  );
}
