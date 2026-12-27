import type { Metadata } from "next";
import { ClassDoor } from "@/components/class/class-door";
import { VOCABULARY_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${VOCABULARY_MASTER_CLASS} · 語彙マスタークラス` };

export default function Page() {
  return <ClassDoor />;
}
