"use client";

/** Tab Latihan kelas Choukai untuk percakapan atau paket yang sedang dibuka (docs/116, docs/128). Paket juga punya ringkasannya sendiri. */
import type { ReactNode } from "react";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { VocabCards, type CardSource } from "@/components/vocab/vocab-drills";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { NumberPad } from "./choukai-exercises";
import { NUMBERS, QUICK, TALK_IDS, TALKS, type NumberKind, type Talk } from "./choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "./choukai-master-text";
import "./choukai-master.css";

const CARDS: CardSource[] = ["random", "review", "mine", "favorite", "incorrect"];
const KINDS: NumberKind[] = ["yen", "time", "date", "room"];
export const talkMaterial = (id: string) => `listening:talk-${id}`;
export const packageMaterial = (id: string) => `listening:pkg-${id}`;

/** Lanjutan percakapan: jawabannya baris berikutnya, pengecohnya baris dari percakapan lain. Pidato satu orang tidak punya balasan. */
function repliesOf(talk: Talk, translations: string[], ask: string): LocalItem[] {
  if (talk.id === "radio") return [];
  const others = TALK_IDS.filter((x) => x !== talk.id && x !== "radio").flatMap((x) => TALKS[x].lines);
  return talk.lines.slice(0, -1).map((line, i) => ({
    id: `reply:${talk.id}:${i}`,
    form: "reply",
    ask,
    listen: `talk:${talk.id}:${i}`,
    options: [talk.lines[i + 1], others[(i * 3) % others.length], others[(i * 3 + 7) % others.length]],
    answer: 0,
    optionsJa: true,
    full: `${line} → ${talk.lines[i + 1]}`,
    meaning: [translations[i], translations[i + 1]].filter(Boolean).join(" → "),
    after: `talk:${talk.id}:${i}-${i + 1}`,
  }));
}

type Props = {
  /** Percakapan MANABI, atau paket yang diterbitkan. */
  talk: Talk | null;
  pack: { id: string; title: string; questions: string[]; summary: ReactNode } | null;
  level: number;
  board: VirtualBoard | null;
  mode: string | null;
  source: string | null;
  onParams: (p: Record<string, string | null>) => void;
  onItem: (x: RunItem | null) => void;
  addHref: string | null;
};

export function ChoukaiDrills({ talk, pack, level, board, mode, source, onParams, onItem, addHref }: Props) {
  const { locale } = useI18n();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const W = PRACTICE_WORDS[locale];
  const L = W.listening;
  const about = talk && T.talk[talk.id];

  const quick: LocalItem[] = [
    ...(talk && about
      ? [{ id: `whole:${talk.id}`, form: "whole", ask: `${L.askWhole} ${about.ask}`, listen: `talk:${talk.id}`, options: talk.options, answer: talk.answer, optionsJa: true, full: talk.options[talk.answer], why: about.why, after: `talk:${talk.id}` }, ...repliesOf(talk, about.lines, L.askReply)]
      : []),
    // Balasannya hanya terdengar, tulisannya baru tampil setelah dijawab
    ...QUICK.map((q, i): LocalItem => ({
      id: `quick:${i}`,
      form: "common",
      ask: L.askQuick,
      listen: `quick:${i}`,
      options: q.replies.map((_, n) => `${n + 1}`),
      answer: q.answer,
      fixed: true,
      full: `${q.ask} → ${q.replies[q.answer].ja}`,
      why: T.quick[i][q.answer],
      notes: q.replies.map((r, n) => (n === q.answer ? null : `${r.ja} ${T.quick[i][n]}`)),
      after: `quick:${i}:${q.answer}`,
    })),
  ];

  const modes: (PracticeMode | ExamMode)[] = [
    ...(pack ? [{ id: "package", testId: "choukai-drill-package", kind: "panel" as const, name: T.packageName, seconds: 0, about: T.drills.package, node: pack.summary }] : []),
    // Soal di dalam paket milik paket itu sendiri, jadi tidak dipisah menurut program
    pack
      ? { id: "questions", testId: "choukai-drill-questions", kind: "server", name: PRACTICE_TEXT[locale].packageExam, seconds: 60, scope: { kind: "listening", question_ids: pack.questions }, forms: examForms(PRACTICE_TEXT[locale], "listening") }
      : { kind: "exam", testId: "choukai-drill-exam", seconds: 60, scope: { kind: "listening", lines: talk?.lines ?? [], keys: [] }, forms: examForms(PRACTICE_TEXT[locale], "listening") },
    { id: "quick", testId: "choukai-drill-quick", kind: "local", name: T.act.quick, seconds: 15, forms: formsOf(L.quick).filter((f) => quick.some((x) => x.form === f.key)), items: quick },
    {
      id: "numbers",
      testId: "choukai-drill-numbers",
      kind: "local",
      name: T.act.numbers,
      seconds: 15,
      note: L.numbersNote,
      forms: KINDS.map((key) => ({ key, name: L.numbers[key][0], note: L.numbers[key][1] })),
      items: NUMBERS.map((q, i): LocalItem => ({ id: `number:${q.clip}`, form: q.kind, ask: T.numbersAsk[q.kind], listen: `number:${i}`, full: q.ja, after: `number:${i}`, custom: (p) => <NumberPad {...p} T={T} q={q} locale={INTL_LOCALE[locale]} /> })),
    },
    {
      id: "flashcard",
      testId: "choukai-drill-flashcard",
      kind: "local",
      unit: "card",
      name: T.act.card,
      seconds: 10,
      forms: formsOf(L.card),
      empty: L.cardNone,
      items: talk && about ? talk.lines.map((ja, i): LocalItem => ({ id: `card:${talk.id}:${i}`, form: "line", ask: "", listen: `talk:${talk.id}:${i}`, front: <span lang="ja">{ja}</span>, back: <b>{about.lines[i]}</b> })) : [],
      more: { label: W.moreCards, open: !!source, onOpen: (open) => onParams({ source: open ? "random" : null }), node: <VocabCards setId={null} level={level} source={source} sources={CARDS} listen /> },
    },
  ];
  const material = pack ? packageMaterial(pack.id) : talkMaterial(talk!.id);
  return (
    <MaterialPractice
      key={material}
      material={material}
      title={pack?.title ?? talk!.ja}
      label={pack?.title ?? talk!.ja}
      level={level}
      modes={modes}
      mode={mode ?? (pack ? "package" : "exam")}
      onMode={(drill) => onParams({ drill, source: null })}
      board={board}
      onItem={onItem}
      addHref={addHref}
      voices
    />
  );
}
