"use client";

/** Papan Huruf Interaktif di Smartboard (docs/117): 書く, 聞く, ことば, 会話 (dari paket buku, docs/142), 拍, あいさつ untuk pertemuan yang dibuka. Suara hanya saat ditekan. */
import { useState } from "react";
import { ArrowRight, Check, Ear, Hand, MessagesSquare, MessageSquareText, PenLine, Rows3 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { ClassLesson, ClassModule } from "@/lib/intro-curriculum";
import type { PackLetters } from "./class-pack";
import { Lines, talkLines } from "./day-lesson";
import { DAY_TEXT } from "./day-text";
import { Beats, Greetings, SoundFailed, Sounds, Words, WritePad } from "./intro-exercises";
import { useIntroSound } from "./intro-sound";
import { INTRO_TEXT, type LearnAct } from "./intro-text";
import "@/components/kanji/kanji-master.css";
import "./intro-master.css";

type BoardStep = LearnAct | "talk";
const STEPS = [
  { id: "write", ja: "書く", icon: PenLine },
  { id: "sound", ja: "聞く", icon: Ear },
  { id: "words", ja: "ことば", icon: MessageSquareText },
  { id: "talk", ja: "会話", icon: MessagesSquare },
  { id: "beats", ja: "拍", icon: Rows3 },
  { id: "greet", ja: "あいさつ", icon: Hand },
] as const satisfies readonly { id: BoardStep; ja: string; icon: unknown }[];

type Props = { module: ClassModule; lesson: ClassLesson; /** Isi bukunya. Percakapannya hanya ada bila paket bukunya sudah diunggah. */ part: PackLetters | null; done: string[]; doneLabel: string; onDone: () => void; onPick: (id: string) => void };

/** key komponen ini = pertemuannya. */
export function IntroLiveBoard({ module, lesson, part, done, doneLabel, onDone, onPick }: Props) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const D = DAY_TEXT[locale];
  const steps = STEPS.filter((s) => s.id !== "talk" || part?.talk.length);
  const [step, setStep] = useState<BoardStep>("write");
  const sound = useIntroSound();
  const at = steps.findIndex((s) => s.id === step);
  const next = module.lessons[module.lessons.findIndex((l) => l.id === lesson.id) + 1];
  const common = { T, sound };
  const go = (s: BoardStep) => {
    sound.stop();
    setStep(s);
  };
  return (
    <div className="kjb" data-testid="intro-live-board" data-step={step}>
      <nav className="kjb-steps" data-count={steps.length} aria-label={T.boardSteps}>
        {steps.map(({ id, ja, icon: Icon }) => (
          <button key={id} type="button" aria-current={step === id ? "step" : undefined} onClick={() => go(id)} data-testid={`intro-step-${id}`}>
            <Icon className="size-4" aria-hidden />
            <b lang="ja">{ja}</b>
            <small>{id === "talk" ? D.letterBoardTalk : T.act[id]}</small>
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
          ) : step === "talk" ? (
            <div className="im-ex">
              <p>{D.lead.talk}</p>
              <Lines lines={talkLines(part!.day, part!.talk, part!.from[2])} sound={sound} />
              <SoundFailed {...common} />
            </div>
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
          {at < steps.length - 1 ? (
            <button type="button" className="kjb-btn is-main" onClick={() => go(steps[at + 1].id)} data-testid="intro-board-next">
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
      <LessonStrip module={module} current={lesson.id} done={done} onPick={onPick} />
      <p className="avc-note">
        {step === "write" ? <SourceLink to="kanjivg" newTab /> : <VoiceSources newTab />}
      </p>
    </div>
  );
}

/** Pelajaran di modul ini, di bawah papan. Modul huruf berisi hari dan pertemuan, jadi yang tampil hanya hari yang sedang dibuka. */
export function LessonStrip({ module, current, done, onPick }: { module: ClassModule; current: string; done: string[]; onPick: (id: string) => void }) {
  const { t, locale } = useI18n();
  const day = module.lessons.find((l) => l.id === current)!.day;
  const letters = module.lessons.some((l) => l.kind === "letters");
  const list = module.lessons.filter((l) => (letters ? l.day === day || l.kind === "day" : true));
  return (
    <nav className="im-strip" aria-label={INTRO_TEXT[locale].pickLesson}>
      {list.map((l) => (
        <button key={l.id} type="button" data-kind={l.kind} aria-current={l.id === current ? "true" : undefined} onClick={() => onPick(l.id)} data-testid={`intro-lesson-${l.id}`}>
          <b>{t(l.kind === "day" ? "intro.day" : "intro.meeting", { n: l.number })}</b>
          <span lang="ja">{l.kind === "day" ? l.sign : l.rows[0][0].kana}</span>
          {done.includes(l.id) && <Check className="size-4" aria-hidden />}
        </button>
      ))}
    </nav>
  );
}
