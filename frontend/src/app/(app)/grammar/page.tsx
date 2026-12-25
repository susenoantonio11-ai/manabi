import type { Metadata } from "next";
import { GrammarMasterClass } from "@/components/grammar/grammar-master-class";
import { GRAMMAR_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${GRAMMAR_MASTER_CLASS} · 文法マスタークラス` };

export default function Page() {
  return <GrammarMasterClass />;
}
