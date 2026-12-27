import type { Metadata } from "next";
import { ClassDoor } from "@/components/class/class-door";
import { DAILY_CONVERSATION_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: DAILY_CONVERSATION_CLASS };

export default function Page() {
  return <ClassDoor />;
}
