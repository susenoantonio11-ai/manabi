import type { Metadata } from "next";
import { Suspense } from "react";
import { JlptSetup } from "@/components/exam/jlpt-setup";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "JLPT Simulation" };

/** Persiapan Simulasi JLPT (docs/76). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <JlptSetup />
    </Suspense>
  );
}
