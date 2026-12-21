import type { Metadata } from "next";
import { Suspense } from "react";
import { KanjiHub } from "@/components/kanji/kanji-hub";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Kanji" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <KanjiHub />
    </Suspense>
  );
}
