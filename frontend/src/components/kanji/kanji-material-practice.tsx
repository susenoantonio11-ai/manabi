"use client";

/** Tab Latihan Kanji Master Class untuk sepuluh kanji di pertemuan yang sedang dibuka (docs/128). */
import { useEffect, useState, type ReactNode } from "react";
import { StrokeOrder } from "@/components/cards/stroke-order";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { quizSchema, type Grade, type KanjiCard, type KanjiQuiz } from "@/lib/kanji-library-schemas";
import { useMeanings } from "@/lib/meanings";
import { KanjiWriting, sendReview } from "./kanji-practice";
import { LiveMean } from "./meaning-lang";

export const kanjiMaterial = (module: number, meeting: number) => `kanji:m${module}-${meeting}`;

/** Kuis kanji pertemuan ini. null = masih dimuat, yang gagal dimuat dilewati. */
function useMeetingQuiz(chars: string, module: number, level: number, /** Bahasa arti. null = artinya masih disiapkan. */ lang: string | null) {
  const [state, setState] = useState<{ key: string; quiz: KanjiQuiz["questions"] } | null>(null);
  const key = `${module}|${chars}|${lang}`;
  useEffect(() => {
    if (!chars || !lang) return;
    let alive = true;
    const quiz = (mode: string) =>
      api(`/kanji-library/quiz?level=${level}&mode=${mode}&n=10&module=${module}&chars=${encodeURIComponent(chars)}&lang=${lang}`, quizSchema)
        .then((r) => r.questions)
        .catch(() => []);
    Promise.all([quiz("meaning"), quiz("reading")]).then(([a, b]) => alive && setState({ key, quiz: [...a, ...b] }));
    return () => {
      alive = false;
    };
  }, [key, chars, module, level, lang]);
  return state?.key === key ? state : null;
}

const readings = (k: Pick<KanjiCard, "onyomi" | "kunyomi">) => [k.onyomi.length && `音 ${k.onyomi.join("、")}`, k.kunyomi.length && `訓 ${k.kunyomi.join("、")}`].filter(Boolean).join("　");

export function KanjiMaterialPractice({ module, meeting, meetingName, cards, level, board, mode, source, onParams, onItem, addHref }: { module: number; meeting: number; meetingName: string; cards: KanjiCard[]; level: number; board: VirtualBoard | null; mode: string | null; source: string | null; onParams: (p: Record<string, string | null>) => void; onItem: (x: RunItem | null) => void; addHref: string | null }) {
  const { t, locale } = useI18n();
  const W = PRACTICE_WORDS[locale];
  const K = W.kanji;
  const chars = cards.map((c) => c.character);
  const M = useMeanings();
  const data = useMeetingQuiz(chars.join(""), module, level, cards.some((k) => M.kanji(k).waiting) ? null : M.lang);
  const name = (key: string) => t(`kanji.view.${key}` as I18nKey);
  const grade = (char: string, right: boolean, kind: Parameters<typeof sendReview>[2]) => {
    const g: Grade = right ? "good" : "again"; // salah = kanji ini masuk Perlu diulang
    sendReview(char, g, kind).catch(() => undefined);
  };
  const meaningOf = (k: KanjiCard) => <LiveMean of={(x) => x.kanji(k)} />;
  const byChar = new Map(cards.map((c) => [c.character, c]));

  const modes: (PracticeMode | ExamMode)[] = [
    { kind: "exam", testId: "kanji-drill-exam", seconds: 30, scope: { kind: "kanji", keys: chars }, forms: examForms(PRACTICE_TEXT[locale], "kanji") },
    {
      id: "quiz",
      testId: "kanji-drill-quiz",
      kind: "local",
      name: name("quiz"),
      seconds: 12,
      note: K.quizNote,
      forms: formsOf(K.quiz),
      items:
        data?.quiz.map((q): LocalItem => {
          const k = byChar.get(q.character);
          return {
            id: `quiz:${q.mode}:${q.character}`,
            form: q.mode,
            chip: q.character,
            ask: q.mode === "meaning" ? K.askMeaning : K.askReading,
            stem: q.character,
            big: true,
            options: q.options,
            answer: q.answer_index,
            optionsJa: q.mode === "reading",
            full: q.character,
            reading: k && readings(k),
            meaning: k && meaningOf(k),
          };
        }) ?? null,
      onAnswer: (x, right) => grade(x.chip!, right, x.form as "meaning" | "reading"),
    },
    {
      id: "writing",
      testId: "kanji-drill-writing",
      kind: "local",
      name: name("writing"),
      seconds: 30,
      forms: formsOf(K.writing),
      items: cards.flatMap((k) =>
        K.writing.map(([form]): LocalItem => ({
          id: `write:${form}:${k.character}`,
          form,
          chip: k.character,
          ask: form === "guided" ? K.askTrace : K.askWrite,
          full: k.character,
          reading: readings(k),
          meaning: meaningOf(k),
          custom: (p) => <WriteIt {...p} char={k.character} guided={form === "guided"} words={K} meaning={meaningOf(k)} reading={readings(k)} />,
        })),
      ),
      onAnswer: (x, right) => grade(x.chip!, right, "writing"),
      more: { label: W.allWriting, open: !!source, onOpen: (open) => onParams({ source: open ? "all" : null }), node: <KanjiWriting key={level} level={level} /> },
    },
  ];
  return (
    <MaterialPractice
      key={kanjiMaterial(module, meeting)}
      material={kanjiMaterial(module, meeting)}
      title=""
      label={`${meetingName}: ${chars.slice(0, 5).join(" ")}`}
      level={level}
      modes={modes}
      mode={mode ?? "exam"}
      onMode={(drill) => onParams({ drill, source: null })}
      chips={{ label: K.chips, all: chars }}
      board={board}
      onItem={onItem}
      addHref={addHref}
    />
  );
}

/** Menulis dengan tangan: contohnya langsung tampil, atau baru setelah siswa menulis dari ingatan. Siswa menilai tulisannya sendiri. */
function WriteIt({ char, guided, words, meaning, reading, done, answered }: { char: string; guided: boolean; words: (typeof PRACTICE_WORDS)["id"]["kanji"]; meaning: ReactNode; reading: string; done: (right: boolean) => void; answered: boolean }) {
  const [shown, setShown] = useState(guided);
  return (
    <div className="mpr-write" data-testid="practice-write">
      <p>
        <b>{meaning}</b> <span lang="ja">{reading}</span>
      </p>
      {shown || answered ? (
        <>
          <StrokeOrder char={char} />
          {!answered && (
            <>
              <p>{words.rate}</p>
              <div className="mpr-actions">
                <button type="button" className="mpr-btn is-line" onClick={() => done(false)} data-testid="practice-write-no">
                  {words.notYet}
                </button>
                <button type="button" className="mpr-btn is-line" onClick={() => done(true)} data-testid="practice-write-yes">
                  {words.neat}
                </button>
              </div>
            </>
          )}
        </>
      ) : (
        <button type="button" className="mpr-btn is-line" onClick={() => setShown(true)} data-testid="practice-write-show">
          {words.show}
        </button>
      )}
    </div>
  );
}
