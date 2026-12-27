import type { Metadata } from "next";
import { KanjiFlashcard } from "@/components/kanji/flashcard/kanji-flashcard";

export const metadata: Metadata = { title: "Kanji Flashcard" };

/** Kartu cincin 単語帳 untuk mengingat kanji dengan cepat (docs/166). */
export default function Page() {
  return <KanjiFlashcard />;
}
