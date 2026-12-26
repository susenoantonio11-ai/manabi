"use client";

/**
 * Satu hari dari buku kurikulum di Smart Classroom (docs/142): papan interaktif dengan langkah yang sama dengan bukunya, isi tab
 * Materi, dan data papannya. Semua isi dan suaranya dari paket buku (class-pack.ts), suara hanya saat ditekan.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, BookOpen, Check, Ear, Hand, Languages, MessagesSquare, Puzzle, WalletCards } from "lucide-react";
import { StrokeOrder } from "@/components/cards/stroke-order";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { fill } from "@/components/course/jlpt-text";
import { RubyLine } from "@/components/questions/ruby-line";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { DayLesson } from "@/lib/intro-curriculum";
import { isJa, plain, rubyTokens } from "@/lib/ruby-text";
import { bookClip, type PackDay, type PackLetters, type PackState } from "./class-pack";
import { DAY_STEP_JA, DAY_STEPS, DAY_TEXT, type DayStep, type DayText } from "./day-text";
import { PlayIcon, SoundFailed } from "./intro-exercises";
import { useIntroSound, type IntroSound } from "./intro-sound";
import { INTRO_TEXT } from "./intro-text";
import "@/components/kanji/kanji-master.css";
import "./intro-master.css";

const ICON = { phrases: Hand, kanji: Languages, words: WalletCards, talk: MessagesSquare, patterns: Puzzle, read: BookOpen, listen: Ear } satisfies Record<DayStep, unknown>;
export const CURRICULUM_HREF = "/about/kurikulum";
/** Satu baris yang bisa didengar. */
export type Line = { ja: string; id?: string; who?: string; clip: string };

export const talkLines = (day: number, talk: [string, string, string][], from = 0): Line[] => talk.map(([who, ja, id], i) => ({ who, ja, id, clip: bookClip(day, `d${from + i}`) }));
const pairs = (day: number, key: string, list: [string, string][]): Line[] => list.map(([ja, id], i) => ({ ja, id, clip: bookClip(day, `${key}${i}`) }));

/** Daftar kalimat atau kata: tekan untuk mendengar, putar semuanya, pelan, dan artinya bisa disembunyikan. */
export function Lines({ lines, sound, meanings = true }: { lines: Line[]; sound: IntroSound; meanings?: boolean }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const [hidden, setHidden] = useState(false);
  const all = `all-${lines[0].clip}`;
  return (
    <>
      <div className="im-row">
        {lines.length > 1 && (
          <button type="button" className="im-btn is-main" onClick={() => sound.toggle(all, lines.map((x) => x.clip))} data-testid="day-play-all">
            {sound.now === all ? D.stop : D.playAll}
          </button>
        )}
        <button type="button" className="im-btn" aria-pressed={sound.slow} onClick={() => sound.setSlow(!sound.slow)} data-testid="day-slow">
          {D.slow}
        </button>
        {meanings && (
          <button type="button" className="im-btn" aria-pressed={hidden} onClick={() => setHidden(!hidden)} data-testid="day-hide">
            {hidden ? D.showMeaning : D.hide}
          </button>
        )}
      </div>
      <div className="im-list is-lines">
        {lines.map((x) => (
          <button key={x.clip} type="button" data-playing={sound.now === x.clip} onClick={() => sound.toggle(x.clip)} data-testid="day-line">
            <PlayIcon on={sound.now === x.clip} />
            <span>
              <b lang="ja">
                {x.who && <i>{x.who}</i>}
                <RubyLine text={x.ja} />
              </b>
              {meanings && x.id && !hidden && <small>{x.id}</small>}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Kanji hari itu: pilih, lihat goresannya, lalu tulis. Pemutar goresannya sama dengan kelas Kanji. */
function KanjiWriter({ day, sound, board = false }: { day: PackDay; sound: IntroSound; board?: boolean }) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const [at, setAt] = useState(0);
  const [char, word, meaning] = day.kanji[at];
  const clip = bookClip(day.n, `k${at}`);
  return (
    <>
      <div className="im-tabs is-kanji" role="group" aria-label={DAY_TEXT[locale].writeKanji}>
        {day.kanji.map(([c, , m], i) => (
          <button key={c} type="button" aria-pressed={i === at} aria-label={`${c}, ${m}`} onClick={() => setAt(i)} data-testid="day-kanji">
            <span lang="ja">{c}</span>
          </button>
        ))}
      </div>
      <div className="im-list is-lines">
        <button type="button" data-playing={sound.now === clip} aria-label={`${sound.now === clip ? T.stop : T.play} ${plain(word)}`} onClick={() => sound.toggle(clip)} data-testid="day-kanji-word">
          <PlayIcon on={sound.now === clip} />
          <span>
            <b lang="ja">
              <RubyLine text={word} />
            </b>
            <small>{meaning}</small>
          </span>
        </button>
      </div>
      <StrokeOrder key={char} char={char} board={board} />
    </>
  );
}

function Patterns({ day, sound }: { day: PackDay; sound: IntroSound }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  return day.patterns.map(([pattern, explain, example, meaning], i) => (
    <div key={pattern} className="im-pattern">
      <h4 lang={isJa(pattern) ? "ja" : "id"}>{pattern}</h4>
      <p>{explain}</p>
      <button type="button" className="im-btn" onClick={() => sound.toggle(bookClip(day.n, `x${i}`, "i"))} data-testid="day-explain">
        {sound.now === bookClip(day.n, `x${i}`, "i") ? D.stop : D.explain}
      </button>
      <Lines lines={[{ ja: example, id: meaning, clip: bookClip(day.n, `p${i}`) }]} sound={sound} />
    </div>
  ));
}

function ReadText({ day, sound }: { day: PackDay; sound: IntroSound }) {
  const read = day.read!;
  return (
    <>
      <h4>{read.title}</h4>
      <Lines lines={read.lines.map((ja, i) => ({ ja, clip: bookClip(day.n, `r${i}`) }))} sound={sound} meanings={false} />
    </>
  );
}

function ListenTalk({ day, sound }: { day: PackDay; sound: IntroSound }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const [open, setOpen] = useState(false);
  const lines = day.listen!.lines.map(([who, ja], i) => ({ who, ja, clip: bookClip(day.n, `l${i}`) }));
  return (
    <>
      <p>
        <b>{day.listen!.ask}</b>
      </p>
      <div className="im-row">
        <button type="button" className="im-btn is-main" onClick={() => sound.toggle("listen", lines.map((x) => x.clip))} data-testid="day-listen">
          {sound.now === "listen" ? D.stop : D.playAll}
        </button>
        <button type="button" className="im-btn" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="day-script">
          {open ? D.hideScript : D.showScript}
        </button>
      </div>
      {open && <Lines lines={lines} sound={sound} meanings={false} />}
    </>
  );
}

const has = (day: PackDay, s: DayStep) => (s === "read" || s === "listen" ? !!day[s] : day[s].length > 0);
export const stepsOf = (day: PackDay) => DAY_STEPS.filter((s) => has(day, s));

function Part({ step, day, sound, board }: { step: DayStep; day: PackDay; sound: IntroSound; board?: boolean }) {
  switch (step) {
    case "phrases":
      return <Lines lines={pairs(day.n, "u", day.phrases)} sound={sound} />;
    case "kanji":
      return <KanjiWriter day={day} sound={sound} board={board} />;
    case "words":
      return <Lines lines={pairs(day.n, "v", day.words)} sound={sound} />;
    case "talk":
      return <Lines lines={talkLines(day.n, day.talk)} sound={sound} />;
    case "patterns":
      return <Patterns day={day} sound={sound} />;
    case "read":
      return <ReadText day={day} sound={sound} />;
    case "listen":
      return <ListenTalk day={day} sound={sound} />;
  }
}

/** Papan interaktif satu hari. key komponen ini = harinya. */
export function DayLiveBoard({ day, done, doneLabel, onDone, onNext, strip }: { day: PackDay; done: boolean; doneLabel: string; onDone: () => void; onNext: (() => void) | null; strip: ReactNode }) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const D = DAY_TEXT[locale];
  const steps = stepsOf(day);
  const [step, setStep] = useState<DayStep>(steps[0]);
  const sound = useIntroSound();
  const at = steps.indexOf(step);
  const go = (s: DayStep) => {
    sound.stop();
    setStep(s);
  };
  return (
    <div className="kjb" data-testid="day-live-board" data-step={step}>
      <nav className="kjb-steps" data-count={steps.length} aria-label={T.boardSteps}>
        {steps.map((s) => {
          const Icon = ICON[s];
          return (
            <button key={s} type="button" aria-current={s === step ? "step" : undefined} onClick={() => go(s)} data-testid={`day-step-${s}`}>
              <Icon className="size-4" aria-hidden />
              <b lang="ja">{DAY_STEP_JA[s]}</b>
              <small>{D.step[s]}</small>
            </button>
          );
        })}
      </nav>
      <div className="avr-chalk kjb-board im-board">
        <div className="im-ex">
          <p>{D.lead[step]}</p>
          <Part key={step} step={step} day={day} sound={sound} board />
          <SoundFailed T={T} sound={sound} />
        </div>
        <div className="kjb-foot im-board-foot">
          <button type="button" className="kjb-btn" aria-pressed={done} onClick={onDone} data-testid="intro-board-done">
            {done && <Check className="size-4" aria-hidden />} {doneLabel}
          </button>
          {at < steps.length - 1 ? (
            <button type="button" className="kjb-btn is-main" onClick={() => go(steps[at + 1])} data-testid="day-board-next">
              {T.nextStep} <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            onNext && (
              <button type="button" className="kjb-btn is-main" onClick={onNext} data-testid="intro-board-next-lesson">
                {T.nextLessonBtn} <ArrowRight className="size-4" aria-hidden />
              </button>
            )
          )}
        </div>
      </div>
      {strip}
      <p className="avc-note">
        {step === "kanji" && <SourceLink to="kanjivg" newTab />} <VoiceSources machine={step === "patterns"} newTab />
      </p>
    </div>
  );
}

/** Tab Materi: seluruh isi hari itu, urutannya sama dengan papan dan bukunya. */
export function DayMaterial({ day, onPractice, actions }: { day: PackDay; onPractice: () => void; actions: ReactNode }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const sound = useIntroSound();
  const notes: [string, string][] = [
    [D.culture, day.culture],
    [D.activity, day.activity],
    [D.review, day.review],
    [D.homework, day.homework],
  ];
  return (
    <div className="im-day" data-testid="day-material">
      <Note title={D.goal} text={day.goal} />
      {D.indonesian && <p className="mcl-note">{D.indonesian}</p>}
      {stepsOf(day).map((s) => (
        <section key={s} className="im-ex" data-testid={`day-part-${s}`}>
          <h3 className="mcl-section">
            {D.step[s]} <span lang="ja">{DAY_STEP_JA[s]}</span>
          </h3>
          <Part step={s} day={day} sound={sound} />
          {s === "read" && <p>{D.readAsk}</p>}
        </section>
      ))}
      <SoundFailed T={INTRO_TEXT[locale]} sound={sound} />
      <div className="im-notes">
        {notes.map(([title, text]) => text && <Note key={title} title={title} text={text} />)}
        {day.sessions.length > 0 && (
          <div>
            <h3>{D.sessions}</h3>
            <dl>
              {day.sessions.map(([time, text]) => (
                <div key={time}>
                  <dt>{time}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      <div className="im-row">
        <button type="button" className="im-btn is-dark" onClick={onPractice} data-testid="day-to-practice">
          {D.toPractice}
        </button>
        <Link href={`${CURRICULUM_HREF}#hari-${day.n}`} className="im-link" data-testid="day-book">
          {D.bookPage}
        </Link>
      </div>
      {actions}
      <p className="mcl-note">
        {day.kanji.length > 0 && <SourceLink to="kanjivg" newTab />} <VoiceSources machine={day.patterns.length > 0} newTab />
      </p>
    </div>
  );
}

function Note({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h3>{title}</h3>
      <p lang="id">
        <RubyLine text={text} />
      </p>
    </div>
  );
}

/** Catatan buku untuk satu pertemuan huruf: cara menulis, huruf yang mirip, pengucapan, dan percakapannya. */
export function LetterNotes({ part, book }: { part: PackLetters; book: string }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const sound = useIntroSound();
  const letters = part.letters.filter((x) => x.how.length || x.note);
  return (
    <div className="im-day" data-testid="letter-notes">
      {D.indonesian && <p className="mcl-note">{D.indonesian}</p>}
      {letters.length > 0 && (
        <section>
          <h3 className="mcl-section">{D.strokes}</h3>
          <div className="im-how">
            {letters.map((x) => (
              <div key={x.k}>
                <b lang="ja">{x.k}</b>
                <div>
                  {x.how.length > 0 && (
                    <ol>
                      {x.how.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ol>
                  )}
                  {x.note && <p>{x.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="im-notes">
        {part.twins && <Note title={D.twins} text={part.twins} />}
        {part.tip && <Note title={D.tip} text={part.tip} />}
      </div>
      {part.talk.length > 0 && (
        <section className="im-ex">
          <h3 className="mcl-section">
            {D.step.talk} <span lang="ja">{DAY_STEP_JA.talk}</span>
          </h3>
          <Lines lines={talkLines(part.day, part.talk, part.from[2])} sound={sound} />
        </section>
      )}
      <SoundFailed T={INTRO_TEXT[locale]} sound={sound} />
      <Link href={`${CURRICULUM_HREF}#${book}`} className="im-link">
        {D.bookPage}
      </Link>
    </div>
  );
}

/** Paket bukunya belum ada, gagal dimuat, atau belum boleh dibuka. Selalu tertulis alasannya. */
export function PackNotice({ pack, admin }: { pack: Exclude<PackState, { state: "ready" }>; admin: boolean }) {
  const { locale } = useI18n();
  const D = DAY_TEXT[locale];
  const { state } = pack;
  if (state === "loading")
    return (
      <p className="mcl-note" role="status">
        {D.loading}
      </p>
    );
  return (
    <div className="im-missing" data-testid={`pack-${state}`} role="status">
      {state === "missing" ? (
        <>
          <b>{D.missingTitle}</b>
          <p>{admin ? D.missingAdmin : D.missingBody}</p>
          {admin && (
            <Link href={CURRICULUM_HREF} className="im-btn is-dark">
              {D.upload}
            </Link>
          )}
        </>
      ) : (
        <>
          <p>{D[state]}</p>
          {state === "failed" && (
            <button type="button" className="im-btn is-dark" onClick={pack.retry}>
              {D.retry}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** Papan pelajaran satu hari: pola pertama, atau kalimat dan kata pertamanya. */
export function dayBoard(lesson: DayLesson, day: PackDay | null): VirtualBoard {
  const meaning = lesson.title;
  if (!day) return { heading: lesson.sign, meaning, examples: [] };
  const pattern = day.patterns.find(([p]) => isJa(p));
  const line = (ja: string, tr: string) => ({ ja: plain(ja), tokens: rubyTokens(ja), tr });
  return {
    heading: pattern?.[0] ?? plain(day.phrases[0]?.[0] ?? day.words[0][0]),
    meaning,
    note: day.patterns[0]?.[1] ?? null,
    examples: [...day.patterns.map(([, , ja, tr]) => line(ja, tr)), ...day.talk.map(([, ja, tr]) => line(ja, tr)), ...day.phrases.map(([ja, tr]) => line(ja, tr))],
  };
}

/** Semua kalimat Jepang hari itu sebagai satu teks, untuk tab Slide. */
export const dayText = (day: PackDay) => [...day.phrases.map((x) => x[0]), ...day.talk.map((x) => x[1]), ...day.patterns.map((x) => x[2]), ...(day.read?.lines ?? [])].filter(isJa).map(plain).join("\n");

export const dayTitle = (T: DayText, n: number) => fill(T.dayPart, { n });
