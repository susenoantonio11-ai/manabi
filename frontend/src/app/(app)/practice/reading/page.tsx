import type { Metadata } from "next";
import { ReadingMasterClass } from "@/components/reading/reading-master-class";
import { READING_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${READING_MASTER_CLASS} · 読解マスタークラス` };

export default function Page() {
  return <ReadingMasterClass />;
}
