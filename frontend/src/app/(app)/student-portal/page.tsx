import type { Metadata } from "next";
import { StudentPortal } from "@/components/portal/student-portal";

export const metadata: Metadata = { title: "Student Portal" };

export default function StudentPortalPage() {
  return <StudentPortal />;
}
