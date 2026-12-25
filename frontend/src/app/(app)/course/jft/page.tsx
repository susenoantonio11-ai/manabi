import type { Metadata } from "next";
import { JftHub } from "@/components/course/jft-hub";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA } from "@/lib/course-labels";

export const metadata: Metadata = { title: `${COURSE_LABEL_JFT} · ${COURSE_LABEL_JFT_JA}` };

export default function JftCoursePage() {
  return <JftHub />;
}
