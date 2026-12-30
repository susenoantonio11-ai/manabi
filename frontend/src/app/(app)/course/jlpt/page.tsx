import type { Metadata } from "next";
import { JlptProgram } from "@/components/course/jlpt-program";
import { COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";

export const metadata: Metadata = { title: `${COURSE_LABEL_JLPT} · ${COURSE_LABEL_JLPT_JA}` };

export default function JlptPage() {
  return <JlptProgram />;
}
