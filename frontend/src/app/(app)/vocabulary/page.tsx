import type { Metadata } from "next";
import { VocabularyMasterClass } from "@/components/vocab/vocab-master-class";
import { VOCABULARY_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${VOCABULARY_MASTER_CLASS} · 語彙マスタークラス` };

export default function Page() {
  return <VocabularyMasterClass />;
}
