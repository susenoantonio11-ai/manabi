import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticlesPage } from "@/components/reading/news/articles-page";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Artikel & Bacaan" };

export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ArticlesPage />
    </Suspense>
  );
}
