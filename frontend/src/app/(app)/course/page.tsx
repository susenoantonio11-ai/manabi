import type { Metadata } from "next";
import { CourseDashboard } from "@/components/course/course-dashboard";

export const metadata: Metadata = { title: "Course" };

export default function CoursePage() {
  return <CourseDashboard />;
}
