import type { Metadata } from "next";
import { Suspense } from "react";
import { DokkaiLibrary } from "@/components/reading/dokkai-library";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Dokkai – Artikel & Bacaan" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <DokkaiLibrary />
    </Suspense>
  );
}
