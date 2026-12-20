import type { Metadata } from "next";
import { Suspense } from "react";
import { IntroduceJapanese } from "@/components/course/introduce-japanese";

export const metadata: Metadata = { title: "Introduce to Japanese" };

export default function IntroduceToJapanesePage() {
  return (
    <Suspense fallback={null}>
      <IntroduceJapanese />
    </Suspense>
  );
}
