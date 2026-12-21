import type { Metadata } from "next";
import { Suspense } from "react";
import { KanjiPracticeClass } from "@/components/kanji/kanji-practice-class";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Kanji Practice" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <KanjiPracticeClass />
    </Suspense>
  );
}
