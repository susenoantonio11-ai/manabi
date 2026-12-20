import type { Metadata } from "next";
import { Suspense } from "react";
import { DokkaiClass } from "@/components/reading/dokkai-class";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Dokkai Class" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DokkaiClass />
    </Suspense>
  );
}
