import type { Metadata } from "next";
import { VocabFlashcard } from "@/components/vocab/flashcard/vocab-flashcard";

export const metadata: Metadata = { title: "Vocabulary Flashcard" };

/** Kartu cincin 単語帳 untuk mengingat kosakata dengan cepat (docs/171). */
export default function Page() {
  return <VocabFlashcard />;
}
