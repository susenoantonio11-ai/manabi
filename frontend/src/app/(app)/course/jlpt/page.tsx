import type { Metadata } from "next";
import { Suspense } from "react";
import { JlptHub } from "@/components/course/jlpt-hub";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "JLPT 日本語能力試験" };

export default function JlptPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <JlptHub />
    </Suspense>
  );
}
