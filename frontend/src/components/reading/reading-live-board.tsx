"use client";

/**
 * Papan Bacaan Interaktif di Smartboard Smart Classroom (docs/115), pasangan papan Kanji dan Kosakata. Satu bacaan = lima
 * langkah di papan hijau yang sama: 読む (arti per kalimat), ことば (empat kata kunci), 指示語 (hal yang tidak ditulis ulang),
 * 順番 (urutan isi), 要点 (judul yang paling pas). Suara hanya saat ditekan (docs/64). Tanda selesai tersimpan di perangkat.
 */
import { useContext, useState, type ReactNode } from "react";
import { ArrowRight, BookOpenText, Check, ChevronLeft, ChevronRight, ListOrdered, MousePointerClick, RotateCcw, Target, WalletCards } from "lucide-react";
import { BoardSoundContext } from "@/components/class/ai-virtual-room";
import { fill } from "@/components/course/jlpt-text";
import { MatchGame } from "@/components/kanji/kanji-live-board";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { isCleared, pad, STEP_IDS, stepsDone, type Done, type StepId } from "./reading-class-data";
import { lessonsOf, say, translate, type ReadingLesson } from "./reading-lessons";
import { READING_MASTER_TEXT } from "./reading-master-text";
import { GistStep, OrderStep, PointStep, ReadStep } from "./reading-steps";
import "@/components/vocab/vocab-board.css";
import "./reading-steps.css";

const k = (key: string) => key as I18nKey;
const STEP = {
  read: { ja: "読む", icon: BookOpenText },
  words: { ja: "ことば", icon: WalletCards },
  point: { ja: "指示語", icon: MousePointerClick },
  order: { ja: "順番", icon: ListOrdered },
  gist: { ja: "要点", icon: Target },
} as const;

export function ReadingLiveBoard({
  lesson,
  done,
  mark,
  onPick,
  onNext,
}: {
  lesson: ReadingLesson;
  done: Done;
  mark: (step: StepId) => void;
  onPick: (l: ReadingLesson) => void;
  /** Bacaan berikutnya. null = bacaan terakhir. */
  onNext: (() => void) | null;
}) {
  const { t, locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const sound = useContext(BoardSoundContext);
  const [at, setAt] = useState<{ id: string; step: StepId | "finish" }>({ id: lesson.id, step: "read" });
  const step = at.id === lesson.id ? at.step : "read";
  const go = (s: StepId | "finish") => setAt({ id: lesson.id, step: s });
  const i = STEP_IDS.findIndex((s) => s === step);
  const left = STEP_IDS.filter((s) => !done[lesson.id]?.includes(s));
  const list = lessonsOf(lesson.level);
  const idx = list.indexOf(lesson);
  const props = { T, lesson, locale, prefix: "reading-board" };

  const body: Record<StepId | "finish", ReactNode> = {
    read: <ReadStep {...props} speak={sound.canSpeak ? sound.speak : null} onDone={() => mark("read")} />,
    words: (
      <MatchGame
        prefix="reading"
        current={lesson.words[0][0]}
        cards={lesson.words.map(([word, reading, ...meaning]) => ({ id: word, front: word, reading, meaning: translate(meaning, locale) }))}
        lead={T.boardMatchLead}
        onResult={() => Promise.resolve()}
        onDone={() => mark("words")}
      />
    ),
    point: <PointStep {...props} onDone={() => mark("point")} />,
    order: <OrderStep {...props} onDone={() => mark("order")} />,
    gist: <GistStep {...props} onDone={() => mark("gist")} />,
    finish: (
      <div className="kjb-finish" data-testid="reading-board-finish">
        <p className={`vb-seal rd-seal${left.length ? "" : " is-clear"}`} lang="ja">
          {lesson.title}
        </p>
        <p className="kjb-praise" lang="ja">
          {left.length ? "もう少し！" : "よくできました！"}
        </p>
        <p>{left.length ? fill(T.notYet, { n: left.length }) : T.cleared}</p>
        <div className="kjb-actions">
          {left.length > 0 && (
            <button type="button" className="kjb-btn" onClick={() => go(left[0])} data-testid="reading-board-resume">
              <RotateCcw className="size-4" aria-hidden /> {T.resume}
            </button>
          )}
          {onNext && (
            <button type="button" className="kjb-btn is-main" onClick={onNext} data-testid="reading-board-next-lesson">
              {T.nextReading} <ArrowRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    ),
  };

  return (
    <div className="kjb rd-board" data-testid="reading-live-board" data-step={step}>
      <nav className="kjb-steps" aria-label={T.boardSteps}>
        {STEP_IDS.map((s) => {
          const ok = !left.includes(s);
          const Icon = STEP[s].icon;
          return (
            <button key={s} type="button" className={ok ? "is-done" : undefined} aria-current={step === s ? "step" : undefined} onClick={() => go(s)} data-testid={`reading-step-${s}`} data-done={ok}>
              {ok ? <Check className="size-4" aria-label={t(k("classDash.done"))} /> : <Icon className="size-4" aria-hidden />}
              <b lang="ja">{STEP[s].ja}</b>
              <small>{T.act[s]}</small>
            </button>
          );
        })}
      </nav>
      <div className="avr-chalk kjb-board">
        <div key={`${lesson.id}|${step}`}>{body[step]}</div>
        {step !== "finish" && (
          <div className="kjb-foot">
            <button type="button" className="kjb-btn is-main" onClick={() => go(STEP_IDS[i + 1] ?? "finish")} data-testid="reading-board-next">
              {i === STEP_IDS.length - 1 ? T.result : T.nextStep} <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <nav className="kjb-strip rd-strip" aria-label={fill(T.lessonsTitle, { l: lesson.level })}>
        <b>{`N${lesson.level}`}</b>
        <button type="button" className="kjb-arrow" disabled={idx <= 0} onClick={() => onPick(list[idx - 1])} aria-label={t(k("dokkai.prev"))}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <ol>
          {list.map((l) => {
            const n = stepsDone(done, l.id);
            const on = l === lesson;
            return (
              <li key={l.id}>
                <button
                  type="button"
                  className={`kj-tile is-${isCleared(done, l.id) ? "mastered" : n ? "learning" : "new"}${on ? " is-on" : ""}`}
                  aria-current={on ? "true" : undefined}
                  aria-label={`${fill(T.readingN, { s: pad(l.number) })}, ${say(l.name, locale)}, ${fill(T.stepsOf, { a: n })}`}
                  onClick={() => onPick(l)}
                  data-testid="reading-board-tile"
                >
                  <span>{say(l.name, locale)}</span>
                  <i style={{ width: `${(n / STEP_IDS.length) * 100}%` }} aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="kjb-arrow" disabled={idx >= list.length - 1} onClick={() => onPick(list[idx + 1])} aria-label={t(k("dokkai.next"))}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </nav>
      <LessonSource lesson={lesson} note={T.boardNote} />
    </div>
  );
}

/** Asal teks bacaan: ditulis MANABI dengan bantuan AI, atau kutipan berita yang teksnya tidak diubah. */
export function LessonSource({ lesson, note }: { lesson: ReadingLesson; note?: string }) {
  const { locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const s = lesson.source;
  return (
    <p className="avc-note" data-collect-ignore data-testid="reading-lesson-source">
      {s && (
        <>
          {T.fromNews}{" "}
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.name}
          </a>
          ,{" "}
          <a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">
            {s.license}
          </a>
          , {T.unchanged}{" "}
        </>
      )}
      {s ? T.aiExercise : T.aiNote} {note}
    </p>
  );
}
