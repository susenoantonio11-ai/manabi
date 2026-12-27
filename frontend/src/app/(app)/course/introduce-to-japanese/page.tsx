import type { Metadata } from "next";
import { IntroExplain } from "@/components/intro/intro-explain";

export const metadata: Metadata = { title: "Introduce to Japanese" };

export default function IntroduceToJapanesePage() {
  return <IntroExplain />;
}
