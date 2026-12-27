import type { Metadata } from "next";
import { ClassDoor } from "@/components/class/class-door";
import { GRAMMAR_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${GRAMMAR_MASTER_CLASS} · 文法マスタークラス` };

export default function Page() {
  return <ClassDoor />;
}
