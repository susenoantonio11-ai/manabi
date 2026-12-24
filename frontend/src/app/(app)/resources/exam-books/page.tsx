import type { Metadata } from "next";
import { AdminGate } from "@/components/auth/admin-gate";
import { ExamBooksPage } from "@/components/exam-books/exam-books-page";

export const metadata: Metadata = { title: "Buku soal simulasi" };

// Buku soal simulasi (docs/104), hanya admin. Backend /exam-books/* juga menolak non-admin (403).
export default function Page() {
  return (
    <AdminGate>
      <ExamBooksPage />
    </AdminGate>
  );
}
