import type { Metadata } from "next";
import { Suspense } from "react";
import { JftBookClass } from "@/components/course/jft-book-class";

export const metadata: Metadata = { title: "Persiapan JFT-Basic A2 (JFT 試験対策)" };

export default function JftBookPage() {
  return (
    <Suspense fallback={null}>
      <JftBookClass />
    </Suspense>
  );
}
