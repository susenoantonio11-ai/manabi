import type { Metadata } from "next";
import { JlptLearningHub } from "@/components/course/jlpt-learning-hub";
import { COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";

export const metadata: Metadata = { title: `${COURSE_LABEL_JLPT} · ${COURSE_LABEL_JLPT_JA}` };

export default function JlptPage() {
  return <JlptLearningHub />;
}
