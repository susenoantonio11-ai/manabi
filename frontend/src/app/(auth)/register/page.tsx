import type { Metadata } from "next";
import { Suspense } from "react";
import { StudentAuthForm } from "@/components/auth/student-auth-form";

export const metadata: Metadata = { title: "Daftar Siswa Baru" };

export default function Page() {
  return (
    <Suspense>
      <StudentAuthForm mode="register" />
    </Suspense>
  );
}
