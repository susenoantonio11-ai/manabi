import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgramSelection } from "@/components/program/program-selection";

export const metadata: Metadata = { title: "Pilih Program Belajar" };

/** Pilih Program Belajar: katalog publik + alur enrollment 4 langkah (paket Program Selection 2026-12-21). */
export default function Page() {
  return (
    <Suspense>
      <ProgramSelection />
    </Suspense>
  );
}
