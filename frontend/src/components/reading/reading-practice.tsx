"use client";

/** Tab Latihan Reading Master Class untuk bacaan yang sedang dibuka (docs/128). */
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, FormInfo, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { VocabCards, type CardSource } from "@/components/vocab/vocab-drills";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { SpeedDrill } from "./reading-drills";
import { say, textOf, translate, type ReadingLesson } from "./reading-lessons";
import { READING_MASTER_TEXT } from "./reading-master-text";

const CARDS: CardSource[] = ["mine", "review", "favorite", "incorrect"];
export const readingMaterial = (id: string) => `reading:${id}`;
/** Empat pilihan arti untuk satu kata buku: yang benar selalu pertama, urutan tampilnya diacak latihan. Daftar kata buku bisa panjang, jadi tidak semuanya dijadikan pilihan. */
const choices = (all: string[], at: number) => [all[at], ...[1, 2, 3].map((k) => all[(at + k * Math.max(1, Math.floor(all.length / 4))) % all.length])];

export function ReadingPractice({ lesson, board, mode, source, onParams, onItem, addHref }: { lesson: ReadingLesson; board: VirtualBoard | null; mode: string | null; source: string | null; onParams: (p: Record<string, string | null>) => void; onItem: (x: RunItem | null) => void; addHref: string | null }) {
  const { locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const W = PRACTICE_WORDS[locale];
  const R = W.reading;
  const lines = textOf(lesson);
  const passage = lines.join("\n");
  const meanings = lesson.words.map(([, , ...m]) => translate(m, locale));
  // Pertemuan dari buku 読解 (docs/161): setiap soal membawa bacaannya sendiri, dan tidak ada soal judul
  const book = lesson.book;
  const quiz: LocalItem[] = [
    ...(book
      ? book.items.map((q, i): LocalItem => ({ id: `read:${lesson.id}:${i + 1}`, form: "content", ask: R.askQuiz, passage: q.passage, stem: q.ask, options: q.options, answer: q.answer, optionsJa: true, full: q.options[q.answer], why: q.why }))
      : [
          ...lesson.quiz.map((q): LocalItem => ({ id: `read:${lesson.id}:${q.ask}`, form: "content", ask: R.askQuiz, passage, stem: q.ask, options: q.options, answer: q.answer, optionsJa: true, full: q.options[q.answer], why: say(q.why, locale) })),
          { id: `read:${lesson.id}:title`, form: "title", ask: R.askTitle, passage, options: lesson.titles.map(([ja]) => ja), answer: 0, optionsJa: true, notes: lesson.titles.map(([, ...m]) => translate(m, locale)), full: lesson.titles[0][0], meaning: translate(lesson.titles[0].slice(1) as [string, string], locale) } satisfies LocalItem,
        ]),
    ...(lesson.words.length >= 4 || !book ? lesson.words.map(([word, reading], i): LocalItem => ({ id: `read:${lesson.id}:${word}`, form: "word", ask: R.askWord, passage: book ? undefined : passage, stem: word, options: book ? choices(meanings, i) : meanings, answer: book ? 0 : i, full: word, reading, meaning: meanings[i] })) : []),
  ];
  const cards: LocalItem[] = [
    ...lesson.words.map(([word, reading], i): LocalItem => ({ id: `card:${lesson.id}:${word}`, form: "word", ask: "", front: <span lang="ja">{word}</span>, back: <><span lang="ja">{reading}</span><b>{meanings[i]}</b></> })),
    ...lesson.lines.map(([, ...m], i): LocalItem => ({ id: `card:${lesson.id}:${i}`, form: "line", ask: "", front: <span lang="ja">{lines[i]}</span>, back: <b>{translate(m, locale)}</b> })),
  ];
  const has = (items: LocalItem[], forms: FormInfo[]) => forms.filter((f) => items.some((x) => x.form === f.key));

  const modes: (PracticeMode | ExamMode)[] = [
    { kind: "exam", testId: "reading-drill-exam", seconds: 60, scope: { kind: "reading", lines, keys: lesson.words.map(([w]) => w) }, forms: examForms(PRACTICE_TEXT[locale], "reading") },
    {
      id: "quiz",
      testId: "reading-drill-quiz",
      kind: "local",
      name: T.act.quiz,
      seconds: 30,
      forms: has(quiz, formsOf(R.quiz)),
      items: quiz,
    },
    ...(lines.length ? [{ id: "speed", testId: "reading-drill-speed", kind: "panel", name: T.act.speed, seconds: 0, about: R.speed, node: <SpeedDrill lesson={lesson} /> } satisfies PracticeMode] : []),
    {
      id: "flashcard",
      testId: "reading-drill-flashcard",
      kind: "local",
      unit: "card",
      name: T.act.card,
      seconds: 10,
      forms: has(cards, formsOf(R.card)),
      items: cards,
      more: { label: W.moreCards, open: !!source, onOpen: (open) => onParams({ source: open ? "mine" : null }), node: <VocabCards setId={null} level={lesson.level} source={source} sources={CARDS} /> },
    },
  ];
  const shown = modes.filter((m) => m.kind !== "local" || m.items?.length);
  return (
    <MaterialPractice
      key={lesson.id}
      material={readingMaterial(lesson.id)}
      title={lesson.title}
      label={lesson.title}
      level={lesson.level}
      modes={shown}
      mode={mode ?? (book ? "quiz" : "exam")}
      onMode={(drill) => onParams({ drill, source: null })}
      board={board}
      onItem={onItem}
      addHref={addHref}
    />
  );
}
