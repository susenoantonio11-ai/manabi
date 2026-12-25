"use client";

/** Tab Latihan Grammar Master Class untuk pola yang sedang dibuka (docs/128). */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, PracticeMode } from "@/components/class/material-practice/practice-model";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { grammarStateSchema, type GrammarDetail } from "@/lib/grammar-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { PatternCards } from "./grammar-drills";
import { emitGrammarChanged } from "./grammar-eco-data";
import { formQuestions, formsIn, VERB_FORMS, type VerbForm } from "./grammar-forms";
import { GRAMMAR_MASTER_TEXT } from "./grammar-master-text";

const FORM_LABEL: Record<VerbForm, string> = { te: "て", nai: "ない", ta: "た", masu: "ます" };
const clozeSchema = z.object({
  items: z.array(
    z.object({
      before: z.string(),
      after: z.string(),
      options: z.array(z.string()),
      answer: z.number(),
      pattern: z.string(),
      own: z.boolean(),
      meaning_id: z.string().nullable(),
      meaning_en: z.string().nullable(),
      note_id: z.string().nullable(),
    }),
  ),
});
type Cloze = z.infer<typeof clozeSchema>["items"];

export const grammarMaterial = (id: string) => `grammar:${id}`;

export function GrammarPractice({ g, level, board, mode, source, onParams, onItem, addHref }: { g: GrammarDetail; level: number; board: VirtualBoard | null; mode: string | null; source: string | null; onParams: (p: Record<string, string | null>) => void; onItem: (x: RunItem | null) => void; addHref: string | null }) {
  const { locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const W = PRACTICE_WORDS[locale];
  const [cloze, setCloze] = useState<Cloze | null>(null);
  useEffect(() => {
    let alive = true;
    api(`/practice/material/cloze/${g.id}`, clozeSchema)
      .then((d) => alive && setCloze(d.items))
      .catch(() => alive && setCloze([]));
    return () => {
      alive = false;
    };
  }, [g.id]);
  const formation = `${g.pattern} ${g.formation} ${g.connections ?? ""}`;
  const used = useMemo(() => formsIn(formation), [formation]);
  const meaning = (locale === "id" ? g.meaning_id : g.meaning_en) || g.meaning_id;

  const modes: (PracticeMode | ExamMode)[] = [
    { kind: "exam", testId: "grammar-drill-exam", seconds: 45, scope: { kind: "grammar", grammar_id: g.id }, forms: examForms(PRACTICE_TEXT[locale], "grammar") },
    {
      id: "form",
      testId: "grammar-drill-form",
      kind: "local",
      name: T.act.quiz,
      seconds: 15,
      note: used.length ? W.grammar.formOnly : W.grammar.formMixed,
      forms: formsOf(W.grammar.form),
      items: formQuestions(used.length ? used : VERB_FORMS).map((q) => ({
        id: `form:${q.form}:${q.verb}`,
        form: q.group,
        ask: fill(T.askForm, { f: FORM_LABEL[q.form] }),
        stem: q.verb,
        big: true,
        options: q.options,
        answer: 0,
        optionsJa: true,
        full: q.options[0],
        why: `${T.rules[q.rule]}${q.form === "ta" ? ` ${T.taRule}` : ""}`,
      })),
    },
    {
      id: "pattern",
      testId: "grammar-drill-pattern",
      kind: "local",
      name: T.act.drill,
      seconds: 25,
      forms: formsOf(W.grammar.drill),
      empty: W.grammar.drillNone,
      items:
        cloze?.map((x) => {
          const full = x.before + x.options[x.answer] + x.after;
          return {
            id: `cloze:${full}`,
            form: x.own ? "own" : "similar",
            ask: W.grammar.askDrill,
            stem: `${x.before}＿＿${x.after}`,
            options: x.options,
            answer: x.answer,
            optionsJa: true,
            full,
            meaning: (locale === "id" && x.meaning_id) || x.meaning_en || x.meaning_id,
            // Bedanya dengan pola ini ditulis di Grammar Library dalam bahasa Indonesia
            why: locale === "id" ? x.note_id : undefined,
          };
        }) ?? null,
    },
    {
      id: "flashcard",
      testId: "grammar-drill-flashcard",
      kind: "local",
      unit: "card",
      name: T.act.card,
      seconds: 10,
      forms: formsOf(W.grammar.card),
      items: [
        {
          id: `card:${g.id}`,
          form: "pattern",
          ask: "",
          front: <span lang="ja">{g.pattern}</span>,
          back: (
            <>
              <b>{meaning}</b>
              {g.formation && <span lang="ja">{g.formation}</span>}
            </>
          ),
        },
        ...g.examples.map((x) => ({ id: `card:${x.ja}`, form: "example", ask: "", front: <span lang="ja">{x.ja}</span>, back: <b>{(locale === "id" ? x.id || x.en : x.en || x.id) || x.reading}</b> })),
        ...g.similar.map((x) => ({ id: `card:${g.id}:${x.pattern}`, form: "similar", ask: "", front: <span lang="ja">{x.pattern}</span>, back: <span lang="id">{x.difference_id}</span> })),
      ],
      // Hanya kartu polanya sendiri yang mengubah status pola
      onAnswer: (x, right) => {
        if (x.form !== "pattern" || (right && g.state.status === "mastered")) return;
        api(`/grammar/${g.id}/state`, grammarStateSchema, { method: "PUT", body: { status: right ? "familiar" : "learning", studied: true } })
          .then(emitGrammarChanged)
          .catch(() => undefined);
      },
      more: { label: W.moreCards, open: !!source, onOpen: (open) => onParams({ source: open ? "level" : null }), node: <PatternCards level={level} source={source} /> },
    },
  ];
  return (
    <MaterialPractice
      key={g.id}
      material={grammarMaterial(g.id)}
      title={g.pattern}
      label={g.pattern}
      level={level}
      modes={modes}
      mode={mode ?? "exam"}
      onMode={(drill) => onParams({ drill, source: null })}
      board={board}
      onItem={onItem}
      addHref={addHref}
    />
  );
}
