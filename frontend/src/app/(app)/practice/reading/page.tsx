import type { Metadata } from "next";
import { Suspense } from "react";
import { DokkaiHub } from "@/components/reading/dokkai-hub";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Dokkai 読解" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DokkaiHub />
    </Suspense>
  );
}
