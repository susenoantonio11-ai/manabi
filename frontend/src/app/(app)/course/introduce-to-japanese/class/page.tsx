import type { Metadata } from "next";
import { Suspense } from "react";
import { IntroduceJapanese } from "@/components/course/introduce-japanese";

export const metadata: Metadata = { title: "Introduce to Japanese Class" };

export default function IntroduceToJapaneseClassPage() {
  return (
    <Suspense fallback={null}>
      <IntroduceJapanese />
    </Suspense>
  );
}
