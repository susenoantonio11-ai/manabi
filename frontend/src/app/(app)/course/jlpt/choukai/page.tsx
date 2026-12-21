import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoukaiMaterials } from "@/components/choukai/choukai-materials";
import { COURSE_LABEL_JLPT } from "@/lib/course-labels";

export const metadata: Metadata = { title: `聴解 · ${COURSE_LABEL_JLPT}` };

/** Paket listening JLPT (dipindah dari Choukai Learning, docs/54). */
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ChoukaiMaterials />
    </Suspense>
  );
}
