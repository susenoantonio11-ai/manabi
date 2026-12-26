import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoukaiLearnClass } from "@/components/choukai/choukai-learn-class";

export const metadata: Metadata = { title: "Daily Conversation Class" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChoukaiLearnClass />
    </Suspense>
  );
}
