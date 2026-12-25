"use client";

/**
 * Kuis bentuk dan Flashcard di tab Latihan Grammar Master Class (docs/113). Kuis bentuk dihitung di perangkat dari aturan
 * (grammar-forms.ts) dan tidak mengubah status belajar. Flashcard memakai pola nyata, nilainya menjadi status pola itu.
 */
import { useEffect, useState } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { grammarItemSchema, grammarStateSchema, type GrammarItem, type GrammarStatus } from "@/lib/grammar-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { emitGrammarChanged, isDue, useGrammarDetail } from "./grammar-eco-data";
import { formQuiz, VERB_FORMS, type VerbForm } from "./grammar-forms";
import { GRAMMAR_MASTER_TEXT } from "./grammar-master-text";
import "./grammar-drills.css";

const FORM_LABEL: Record<VerbForm, string> = { te: "て", nai: "ない", ta: "た", masu: "ます" };

export function FormQuiz() {
  const { locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const [form, setForm] = useState<VerbForm | null>(null);
  const [quiz, setQuiz] = useState(() => formQuiz(null));
  const [picked, setPicked] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const start = (f: VerbForm | null) => {
    setForm(f);
    setQuiz(formQuiz(f));
    setPicked([]);
    setAt(0);
  };
  const q = quiz[at];
  const answer = picked[at];
  const missed = quiz.filter((x, i) => picked[i] !== x.answer);
  return (
    <div className="gd" data-testid="grammar-form-quiz">
      <div className="dk-roadmap-levels" role="group" aria-label={T.pickForm}>
        {[null, ...VERB_FORMS].map((f) => (
          <button key={f ?? "all"} type="button" aria-pressed={form === f} className={`dk-level is-sm${form === f ? " is-on" : ""}`} onClick={() => start(f)} data-testid={`grammar-form-quiz-${f ?? "all"}`}>
            {f ? <span lang="ja">{FORM_LABEL[f]}</span> : T.mixed}
          </button>
        ))}
      </div>
      {q ? (
        <>
          <p className="dk-muted">{fill(T.questionOf, { n: at + 1, total: quiz.length })}</p>
          <p className="gd-ask">{fill(T.askForm, { f: FORM_LABEL[q.form] })}</p>
          <p className="gd-big" lang="ja">
            {q.verb}
          </p>
          <div className="gd-options">
            {q.options.map((o, i) => (
              <button
                key={o}
                type="button"
                disabled={answer !== undefined}
                aria-pressed={answer === i}
                className={answer === undefined ? undefined : i === q.answer ? "is-right" : i === answer ? "is-wrong" : undefined}
                onClick={() => setPicked([...picked, i])}
                data-right={i === q.answer || undefined}
                data-testid="grammar-form-option"
              >
                <b>{i + 1}</b> <span lang="ja">{o}</span>
              </button>
            ))}
          </div>
          <p className="gd-why" aria-live="polite" data-testid="grammar-form-why">
            {answer !== undefined && (
              <>
                <b>{answer === q.answer ? T.right : fill(T.wrong, { a: q.options[q.answer] })}</b> {T.rules[q.rule]} {q.form === "ta" && T.taRule}
              </>
            )}
          </p>
          {answer !== undefined && (
            <div className="mcl-actions">
              <button type="button" className="dk-btn" onClick={() => setAt(at + 1)} data-testid="grammar-form-next">
                {at + 1 < quiz.length ? T.nextQuestion : T.seeResult} <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="grammar-form-result">
          <b>{fill(T.result, { a: quiz.length - missed.length, n: quiz.length })}</b>
          {missed.length > 0 && (
            <>
              <p>{T.resultMissed}</p>
              <ul lang="ja">
                {missed.map((x) => (
                  <li key={x.verb}>
                    {x.verb} → {x.options[x.answer]}
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="mcl-outline-btn" onClick={() => start(form)}>
            <RotateCcw className="size-4" aria-hidden /> {T.newQuiz}
          </button>
        </div>
      )}
    </div>
  );
}

const SOURCES = ["review", "level", "favorite"] as const;
type Source = (typeof SOURCES)[number];
/** Lupa dan Sulit = masih dipelajari (muncul lagi besok), Ingat = dipahami, Mudah = dikuasai. Urutannya sama dengan T.grades. */
const GRADES: GrammarStatus[] = ["learning", "learning", "familiar", "mastered"];

export function PatternCards({ level, source: asked }: { level: number; source: string | null }) {
  const { locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const [source, setSource] = useState<Source>(SOURCES.find((x) => x === asked) ?? "level");
  const [reload, setReload] = useState(0);
  const key = `${source}|${level}|${reload}`;
  // Kartunya disimpan sekali per sesi, supaya urutannya tidak berubah setiap kali satu kartu dinilai.
  const [deck, setDeck] = useState<{ key: string; items: GrammarItem[]; failed: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState<"busy" | "failed" | null>(null);
  useEffect(() => {
    let alive = true;
    const query = { review: "status=learning", level: `level=${level}`, favorite: "favorite=true" }[source];
    const show = (items: GrammarItem[], failed: boolean) => {
      if (!alive) return;
      setDeck({ key, items, failed });
      setAt(0);
      setFlipped(false);
      setSaving(null);
    };
    api(`/grammar?${query}`, z.array(grammarItemSchema))
      .then((items) => show(source === "review" ? items.filter((g) => isDue(g)) : items, false))
      .catch(() => show([], true));
    return () => {
      alive = false;
    };
  }, [key, source, level]);
  const ready = deck?.key === key ? deck : null;
  const g = ready?.items[at] ?? null;
  const { detail } = useGrammarDetail(g?.id ?? null);
  const d = detail?.data;
  const example = d?.examples[0];
  const translation = example && (locale === "id" ? example.id || example.en : example.en || example.id);

  async function grade(status: GrammarStatus) {
    if (!g) return;
    setSaving("busy");
    try {
      await api(`/grammar/${g.id}/state`, grammarStateSchema, { method: "PUT", body: { status, studied: true } });
      setSaving(null);
      setAt(at + 1);
      setFlipped(false);
      emitGrammarChanged();
    } catch {
      setSaving("failed");
    }
  }

  return (
    <div className="gd" data-testid="grammar-cards">
      <div className="dk-roadmap-levels" role="group" aria-label={T.cardSource}>
        {SOURCES.map((x) => (
          <button key={x} type="button" aria-pressed={source === x} className={`dk-level is-sm${source === x ? " is-on" : ""}`} onClick={() => setSource(x)} data-testid={`grammar-cards-${x}`}>
            {fill(T.sources[x], { l: level })}
          </button>
        ))}
      </div>
      {!ready ? (
        <div className="dk-skeleton h-48" />
      ) : g ? (
        <>
          <p className="dk-muted">
            {fill(T.cardOf, { n: at + 1, total: ready.items.length })}. {T.cardAsk}
          </p>
          <button type="button" className="gd-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="grammar-flashcard">
            <span className="gd-card__pattern" lang="ja">
              {g.pattern}
            </span>
            {flipped ? (
              <>
                <b>{locale === "id" ? g.meaning_id : g.meaning_en || g.meaning_id}</b>
                {d?.formation && <span lang="ja">{d.formation}</span>}
                {example && <span lang="ja">{example.ja}</span>}
                {translation && <span>{translation}</span>}
              </>
            ) : (
              <span>{T.cardFlip}</span>
            )}
          </button>
          {flipped && (
            <div className="gd-grades">
              {GRADES.map((status, i) => (
                <button key={i} type="button" className="mcl-outline-btn" disabled={saving === "busy"} onClick={() => void grade(status)} data-testid={`grammar-grade-${i}`}>
                  {T.grades[i]}
                </button>
              ))}
            </div>
          )}
          {saving === "failed" && (
            <p className="mcl-note" role="alert">
              {T.saveFailed}
            </p>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="grammar-cards-end">
          <b>{ready.failed ? T.failed : ready.items.length ? fill(T.cardsDone, { n: ready.items.length }) : fill(T.cardsNone[source], { l: level })}</b>
          {(ready.failed || ready.items.length > 0) && (
            <button type="button" className="mcl-outline-btn" onClick={() => setReload(reload + 1)}>
              <RotateCcw className="size-4" aria-hidden /> {T.cardsAgain}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
