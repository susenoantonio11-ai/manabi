import type { Metadata } from "next";
import { KanjiMasterClass } from "@/components/kanji/kanji-master-class";
import { KANJI_MASTER_CLASS } from "@/lib/brand-assets";

export const metadata: Metadata = { title: `${KANJI_MASTER_CLASS} · 漢字マスタークラス` };

export default function Page() {
  return <KanjiMasterClass />;
}
