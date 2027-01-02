import type { Metadata } from "next";
import { ClassDoor } from "@/components/class/class-door";
import { KANJI_VOCABULARY_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${KANJI_VOCABULARY_CLASS} · 漢字・語彙マスタークラス` };

export default function Page() {
  return <ClassDoor />;
}
