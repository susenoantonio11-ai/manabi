import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JftClass } from "@/components/course/jft-class";
import { JFT_CATEGORIES, jftClass } from "@/lib/jft-curriculum";
import { COURSE_LABEL_JFT } from "@/lib/course-labels";

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return JFT_CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = jftClass((await params).category);
  return { title: def ? `${def.name} (${def.ja})` : COURSE_LABEL_JFT };
}

export default async function JftClassPage({ params }: Props) {
  const def = jftClass((await params).category);
  if (!def) notFound();
  return (
    <Suspense fallback={null}>
      <JftClass def={def} />
    </Suspense>
  );
}
