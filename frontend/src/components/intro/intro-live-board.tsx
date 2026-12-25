"use client";

/** Papan Huruf Interaktif di Smartboard (docs/117): 書く, 聞く, ことば, 拍, あいさつ untuk pertemuan yang dibuka. Suara hanya saat ditekan. */
import { useState } from "react";
import { ArrowRight, Check, Ear, Hand, MessageSquareText, PenLine, Rows3 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { ClassLesson, ClassModule } from "@/lib/intro-curriculum";
import { Beats, Greetings, Sounds, Words, WritePad } from "./intro-exercises";
import { useIntroSound } from "./intro-sound";
import { INTRO_TEXT, type LearnAct } from "./intro-text";
import "@/components/kanji/kanji-master.css";
import "./intro-master.css";

const STEPS = [
  { id: "write", ja: "書く", icon: PenLine },
  { id: "sound", ja: "聞く", icon: Ear },
  { id: "words", ja: "ことば", icon: MessageSquareText },
  { id: "beats", ja: "拍", icon: Rows3 },
  { id: "greet", ja: "あいさつ", icon: Hand },
] as const satisfies readonly { id: LearnAct; ja: string; icon: unknown }[];

type Props = { module: ClassModule; lesson: ClassLesson; done: string[]; doneLabel: string; onDone: () => void; onPick: (id: string) => void };

/** key komponen ini = pertemuannya. */
export function IntroLiveBoard({ module, lesson, done, doneLabel, onDone, onPick }: Props) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const [step, setStep] = useState<LearnAct>("write");
  const sound = useIntroSound();
  const at = STEPS.findIndex((s) => s.id === step);
  const next = module.lessons[module.lessons.indexOf(lesson) + 1];
  const common = { T, sound };
  const go = (s: LearnAct) => {
    sound.stop();
    setStep(s);
  };
  return (
    <div className="kjb" data-testid="intro-live-board" data-step={step}>
      <nav className="kjb-steps" aria-label={T.boardSteps}>
        {STEPS.map(({ id, ja, icon: Icon }) => (
          <button key={id} type="button" aria-current={step === id ? "step" : undefined} onClick={() => go(id)} data-testid={`intro-step-${id}`}>
            <Icon className="size-4" aria-hidden />
            <b lang="ja">{ja}</b>
            <small>{T.act[id]}</small>
          </button>
        ))}
      </nav>
      <div className="avr-chalk kjb-board im-board">
        <div>
          <p className="kjb-lead">
            {fill(T.lessonN, { n: lesson.number })} · <b lang="ja">{lesson.range}</b>
          </p>
          {step === "write" ? (
            <WritePad {...common} letters={lesson.rows.flat()} />
          ) : step === "sound" ? (
            <Sounds {...common} rows={lesson.rows} />
          ) : step === "words" ? (
            <Words {...common} words={lesson.examples} locale={locale} lead={T.lessonWords} />
          ) : step === "beats" ? (
            <Beats {...common} />
          ) : (
            <Greetings {...common} />
          )}
        </div>
        <div className="kjb-foot im-board-foot">
          <button type="button" className="kjb-btn" aria-pressed={done.includes(lesson.id)} onClick={onDone} data-testid="intro-board-done">
            {done.includes(lesson.id) && <Check className="size-4" aria-hidden />} {doneLabel}
          </button>
          {at < STEPS.length - 1 ? (
            <button type="button" className="kjb-btn is-main" onClick={() => go(STEPS[at + 1].id)} data-testid="intro-board-next">
              {T.nextStep} <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            next && (
              <button type="button" className="kjb-btn is-main" onClick={() => onPick(next.id)} data-testid="intro-board-next-lesson">
                {T.nextLessonBtn} <ArrowRight className="size-4" aria-hidden />
              </button>
            )
          )}
        </div>
      </div>
      <nav className="im-strip" aria-label={T.pickLesson}>
        {module.lessons.map((l) => (
          <button key={l.id} type="button" aria-current={l === lesson ? "true" : undefined} aria-label={fill(T.lessonN, { n: l.number })} onClick={() => onPick(l.id)} data-testid={`intro-lesson-${l.id}`}>
            <b>{l.number}</b>
            <span lang="ja">{l.rows[0][0].kana}</span>
            {done.includes(l.id) && <Check className="size-4" aria-hidden />}
          </button>
        ))}
      </nav>
      <p className="avc-note">
        {step === "write" ? <SourceLink to="kanjivg" newTab /> : <VoiceSources newTab />}
      </p>
    </div>
  );
}
