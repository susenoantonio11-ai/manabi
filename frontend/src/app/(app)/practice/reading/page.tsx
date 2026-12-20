import type { Metadata } from "next";
import { Suspense } from "react";
import { ReadingStudio } from "@/components/reading/reading-studio";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Reading" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ReadingStudio />
    </Suspense>
  );
}
