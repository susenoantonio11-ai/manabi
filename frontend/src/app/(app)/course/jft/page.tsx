import type { Metadata } from "next";
import { JftCourse } from "@/components/course/jft-course";

export const metadata: Metadata = { title: "JFT-Basic Course" };

export default function JftCoursePage() {
  return <JftCourse />;
}
