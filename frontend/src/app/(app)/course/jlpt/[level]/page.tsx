import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JlptLevel } from "@/components/course/jlpt-level";
import { COURSE_LABEL_JLPT } from "@/lib/course-labels";
import { JLPT_LEVEL_ART, parseJlptLevel } from "@/lib/jlpt-landing";

type Props = { params: Promise<{ level: string }> };

export const generateStaticParams = () => JLPT_LEVEL_ART.map(({ level }) => ({ level: `n${level}` }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const level = parseJlptLevel((await params).level);
  return { title: level ? `${COURSE_LABEL_JLPT} N${level}` : COURSE_LABEL_JLPT };
}

export default async function JlptLevelPage({ params }: Props) {
  const level = parseJlptLevel((await params).level);
  if (!level) notFound();
  return <JlptLevel level={level} />;
}
