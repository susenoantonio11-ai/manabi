"use client";

/**
 * Kelas Kanji Practice (/kanji/practice?level=N|jft&q=POS&tab=…). Mockup 03_Kanji_Practice_Class diseragamkan dengan
 * Grammar/Dokkai Practice: mesin sesi Learning Materials yang sama (kategori "kanji", soal Question Bank nyata),
 * Latihan 1, 2, 3… (10 soal per latihan), roadmap per sumber materi, pilihan di bawah soal, kunci dan pembahasan
 * setelah menjawab, JLPT N5 sampai N1 + JFT (materi berjudul/folder "JFT"). Tanpa materi = status kosong yang jujur.
 */
import { GrammarPracticeClass, type PracticeClassConfig } from "@/components/grammar/grammar-practice-class";
import type { DokkaiLevel } from "@/components/reading/dokkai-data";
import { readKanjiLevel, saveKanjiLevel } from "./kanji-eco-data";

const KANJI_PRACTICE: PracticeClassConfig = {
  category: "kanji",
  ns: "kanjiEco",
  base: "/kanji",
  hubLabel: "Kanji (漢字)",
  name: "Kanji",
  titleJa: "漢字",
  jftHref: "/course/jft/kanji",
  testPrefix: "kanji",
  drillHref: "/kanji/learn?tab=practice",
  readLevel: (f) => readKanjiLevel(f),
  saveLevel: (l: DokkaiLevel) => saveKanjiLevel(l),
};

export function KanjiPracticeClass() {
  return <GrammarPracticeClass cfg={KANJI_PRACTICE} />;
}
