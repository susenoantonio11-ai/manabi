import type { Metadata } from "next";
import { JftCourse } from "@/components/course/jft-course";
import { COURSE_LABEL_JFT } from "@/lib/course-labels";

export const metadata: Metadata = { title: COURSE_LABEL_JFT };

export default function JftCoursePage() {
  return <JftCourse />;
}
