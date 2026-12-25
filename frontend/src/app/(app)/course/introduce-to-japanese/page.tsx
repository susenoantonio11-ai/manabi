import type { Metadata } from "next";
import { IntroMaster } from "@/components/intro/intro-master";

export const metadata: Metadata = { title: "Introduce to Japanese" };

export default function IntroduceToJapanesePage() {
  return <IntroMaster />;
}
