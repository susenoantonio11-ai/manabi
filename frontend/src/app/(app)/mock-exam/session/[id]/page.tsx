import type { Metadata } from "next";
import { Suspense } from "react";
import { JlptSimulation } from "@/components/exam/jlpt-simulation";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "JLPT Simulation" };

/** Ruang Simulasi JLPT: mengerjakan dan melihat hasil (docs/76). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <JlptSimulation />
    </Suspense>
  );
}
