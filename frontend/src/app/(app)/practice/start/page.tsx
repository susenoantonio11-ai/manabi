import type { Metadata } from "next";
import { Suspense } from "react";
import { PracticeStart } from "@/components/practice/practice-start";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Latihan" };

/** Pembuka sesi latihan cepat (Review, Acak, Bookmark, latihan per kategori): langsung ke halaman sesi. */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PracticeStart />
    </Suspense>
  );
}
