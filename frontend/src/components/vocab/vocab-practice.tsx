"use client";

/** Tab Latihan Vocabulary Master Class untuk sepuluh kata di pertemuan yang sedang dibuka (docs/128). */
import { useEffect, useMemo, useRef } from "react";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { LiveMean } from "@/components/kanji/meaning-lang";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useMeanings } from "@/lib/meanings";
import type { VocabWord } from "@/lib/vocab-schemas";
import { gradeWord, recordAnswer } from "./vocab-class-data";
import { VocabCards } from "./vocab-drills";
import { VOCAB_MASTER_TEXT } from "./vocab-master-text";
import { meaningItem, readingItem, wordItem, writingItem, type QuizItem } from "./vocab-quiz";

export const vocabMaterial = (setId: string, meeting: number) => `vocabulary:${setId}-${meeting}`;

export function VocabPractice({ setId, meeting, name, words, pool, level, board, mode, source, onParams, onItem, addHref }: { setId: string; meeting: number; name: string; words: VocabWord[]; pool: VocabWord[]; level: number; board: VirtualBoard | null; mode: string | null; source: string | null; onParams: (p: Record<string, string | null>) => void; onItem: (x: RunItem | null) => void; addHref: string | null }) {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const W = PRACTICE_WORDS[locale];
  // Satu tulisan bisa punya dua bacaan, jadi katanya dikenali dari id-nya
  const latest = useRef(new Map<string, VocabWord>());
  useEffect(() => {
    latest.current = new Map(words.map((w) => [`${w.vocabulary_id}`, w]));
  }, [words]);
  const wordOf = (x: LocalItem) => latest.current.get(x.id.split(":")[1]);

  const M = useMeanings();
  const waiting = pool.some((w) => M.word(w).waiting);
  // Pilihan jawabannya hanya kata yang artinya sudah ada di bahasa ini. Kata pertemuan ini belum lengkap = semuanya bahasa Inggris.
  const own = words.every((w) => M.word(w).lang === M.lang);
  const textOf = (w: VocabWord) => (own ? M.word(w).lang === M.lang && M.word(w).text : w.meanings_en.slice(0, 2).join(", ") || w.meaning_id) || "";
  const texts = pool.map(textOf).join("|");

  const quizzes = useMemo(() => {
    const make = (form: string, build: (w: VocabWord) => QuizItem | null) => words.flatMap((w) => build(w) ?? []).map((q) => ({ form, q }));
    return {
      reading: [...make("read", (w) => readingItem(w, pool)), ...make("write", (w) => writingItem(w, pool))],
      meaning: [...make("meaning", (w) => meaningItem(w, pool, textOf)), ...make("word", (w) => wordItem(w, pool, textOf))],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- texts dari meanings, supaya urutannya tidak teracak ulang setiap arti lain dimuat
  }, [words, pool, texts]);
  const meaning = (w: VocabWord) => <LiveMean of={(x) => x.word(w)} />;
  const itemOf = ({ form, q }: { form: string; q: QuizItem }): LocalItem => ({
    id: `${form}:${q.word.vocabulary_id}`,
    form,
    chip: q.word.term,
    ask: { read: T.askReading, write: W.vocabulary.askWriting, meaning: T.askMeaning, word: W.vocabulary.askWord }[form]!,
    stem: form === "write" ? q.word.reading : form === "word" ? textOf(q.word) : q.word.term,
    big: form !== "word",
    options: q.options,
    answer: q.answer,
    optionsJa: form !== "meaning",
    full: q.word.term,
    reading: q.word.reading,
    meaning: meaning(q.word),
  });
  const onAnswer = (x: LocalItem, right: boolean) => {
    const w = wordOf(x);
    if (w) recordAnswer(w, right).catch(() => undefined);
  };

  const modes: (PracticeMode | ExamMode)[] = [
    { kind: "exam", testId: "vocabulary-drill-exam", seconds: 30, scope: { kind: "vocabulary", keys: words.map((w) => w.term) }, forms: examForms(PRACTICE_TEXT[locale], "vocabulary") },
    { id: "reading", testId: "vocabulary-drill-reading", kind: "local", name: T.act.reading, seconds: 10, forms: formsOf(W.vocabulary.reading), items: quizzes.reading.map(itemOf), empty: T.quizNone, onAnswer },
    { id: "meaning", testId: "vocabulary-drill-meaning", kind: "local", name: T.act.quiz, seconds: 10, forms: formsOf(W.vocabulary.meaning), items: waiting ? null : quizzes.meaning.map(itemOf), empty: T.quizNone, onAnswer },
    {
      id: "flashcard",
      testId: "vocabulary-drill-flashcard",
      kind: "local",
      unit: "card",
      name: T.act.card,
      seconds: 10,
      forms: formsOf(W.vocabulary.card),
      items: words.flatMap((w): LocalItem[] => {
        const ex = w.example;
        const word: LocalItem = { id: `card:${w.vocabulary_id}`, form: "word", chip: w.term, ask: "", front: <span lang="ja">{w.term}</span>, back: <><span lang="ja">{w.reading}</span><b>{meaning(w)}</b></> };
        return ex ? [word, { id: `sentence:${w.vocabulary_id}`, form: "sentence", chip: w.term, ask: "", front: <span lang="ja">{ex.ja}</span>, back: <><b><LiveMean of={(x) => x.example(ex)} /></b><span lang="ja">{w.term}（{w.reading}）</span></> }] : [word];
      }),
      onAnswer: (x, right) => {
        const w = wordOf(x);
        if (w && x.form === "word") gradeWord(w, right ? "good" : "again").catch(() => undefined);
      },
      more: { label: W.moreCards, open: !!source, onOpen: (open) => onParams({ source: open ? "review" : null }), node: <VocabCards setId={setId} level={level} source={source} /> },
    },
  ];
  return (
    <MaterialPractice
      key={vocabMaterial(setId, meeting)}
      material={vocabMaterial(setId, meeting)}
      title=""
      label={name}
      level={level}
      modes={modes}
      mode={mode ?? "exam"}
      onMode={(drill) => onParams({ drill, source: null })}
      chips={{ label: W.vocabulary.chips, all: [...new Set(words.map((w) => w.term))] }}
      board={board}
      onItem={onItem}
      addHref={addHref}
    />
  );
}
