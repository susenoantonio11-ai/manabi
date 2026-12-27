import type { Metadata } from "next";
import { ClassDoor } from "@/components/class/class-door";
import { READING_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${READING_MASTER_CLASS} · 読解マスタークラス` };

export default function Page() {
  return <ClassDoor />;
}
