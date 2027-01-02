import type { Metadata } from "next";
import { KanjiVocabularyLanding } from "@/components/landing/landing-page";
import { KANJI_VOCABULARY_CLASS } from "@/lib/brand-assets";
import { KANJI_VOCABULARY_PAGE } from "@/lib/class-doors";

// Kanji dan kosakata dalam satu program (docs/244), terbuka untuk semua orang
export const metadata: Metadata = {
  title: { absolute: `${KANJI_VOCABULARY_CLASS} | MANABI 学び` },
  description: "Kanji dan kosakata bahasa Jepang dari N5 sampai N1 dalam satu kelas: goresan, asal-usul, kata yang memakainya, dan jadwal ulang.",
  alternates: { canonical: KANJI_VOCABULARY_PAGE },
};

export default function Page() {
  return <KanjiVocabularyLanding />;
}
