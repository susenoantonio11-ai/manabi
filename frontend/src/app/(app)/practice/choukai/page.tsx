import type { Metadata } from "next";
import { ChoukaiMasterClass } from "@/components/choukai/choukai-master-class";

export const metadata: Metadata = { title: "Daily Conversation Class" };

export default function Page() {
  return <ChoukaiMasterClass />;
}
