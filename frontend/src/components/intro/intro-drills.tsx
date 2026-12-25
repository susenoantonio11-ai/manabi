"use client";

/** Tab Latihan kelas Introduce to Japanese (docs/117), sama di tab kelas dan di Smart Classroom. Jawabannya mengisi catatan huruf. */
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { ClassLesson } from "@/lib/intro-curriculum";
import { LESSONS } from "./intro-data";
import { Arrange, Cards, Guess, ListenPick } from "./intro-exercises";
import { dueLetters, missedLetters, type Grade, type Progress } from "./intro-progress";
import { useIntroSound } from "./intro-sound";
import { INTRO_TEXT, PRACTICE } from "./intro-text";
import "@/components/grammar/grammar-drills.css";
import "@/components/kanji/kanji-master.css";
import "./intro-master.css";

const SOURCES = ["lesson", "due", "missed"] as const;
type Props = {
  lesson: ClassLesson;
  drill: string | null;
  cards: string | null;
  onChange: (patch: { drill: string; cards?: string }) => void;
  progress: Progress;
  now: number;
  ready: boolean;
  onAnswer: (kana: string, right: boolean) => void;
  onGrade: (kana: string, grade: Grade) => void;
  onFinish: (score: number, total: number) => void;
};

export function IntroDrills({ lesson, drill, cards, onChange, progress, now, ready, onAnswer, onGrade, onFinish }: Props) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const sound = useIntroSound();
  const mode = PRACTICE.find((x) => x === drill) ?? "quiz";
  const source = SOURCES.find((x) => x === cards) ?? "lesson";
  const letters = lesson.rows.flat();
  const common = { T, sound, letters };
  const kana = { lesson: letters.map((x) => x.kana), due: dueLetters(progress, now), missed: missedLetters(progress) }[source];
  const all = LESSONS.flatMap((l) => l.rows.flat());
  return (
    <div className="kj-drill" data-testid="intro-practice">
      <div className="gd-modes" role="group" aria-label={T.drillModes}>
        {PRACTICE.map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={mode === x}
            onClick={() => {
              sound.stop();
              onChange({ drill: x });
            }}
            data-testid={`intro-drill-${x}`}
          >
            <b>{T.act[x]}</b>
            <span>{T.actNote[x]}</span>
          </button>
        ))}
      </div>
      <div className="im-drill">
        {mode === "quiz" ? (
          <Guess key={lesson.id} {...common} onAnswer={onAnswer} onFinish={onFinish} />
        ) : mode === "listen" ? (
          <ListenPick key={lesson.id} {...common} onAnswer={onAnswer} />
        ) : mode === "arrange" ? (
          <Arrange key={lesson.id} {...common} words={lesson.examples} locale={locale} />
        ) : (
          <>
            <div className="im-tabs is-three" role="group" aria-label={T.cardSource}>
              {SOURCES.map((x) => (
                <button key={x} type="button" aria-pressed={source === x} onClick={() => onChange({ drill: "cards", cards: x })} data-testid={`intro-cards-${x}`}>
                  {T.cardSources[x]}
                </button>
              ))}
            </div>
            {ready && <Cards key={`${lesson.id}${source}`} {...common} letters={kana.flatMap((c) => all.find((x) => x.kana === c) ?? [])} words={LESSONS.flatMap((l) => l.examples)} locale={locale} none={T.cardsNone[source]} onGrade={onGrade} />}
          </>
        )}
        <p className="mcl-note">
          <VoiceSources newTab />
        </p>
      </div>
    </div>
  );
}
