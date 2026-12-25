"use client";

/** "Belajar dan latihan di satu kelas" (docs/117): contoh isi kelas dengan baris か, tidak disimpan. Lengkapnya di Smart Classroom. */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { introRoomHref } from "@/lib/practice-links";
import { DEMO_ROW, FIRST_WORDS, VOWELS } from "./intro-data";
import { Arrange, Beats, Cards, Greetings, Guess, ListenPick, Sounds, Words, WritePad } from "./intro-exercises";
import type { IntroSound } from "./intro-sound";
import { LEARN, PRACTICE, type IntroText, type LearnAct, type PracticeAct } from "./intro-text";

const TEN = [...VOWELS, ...DEMO_ROW];
const isPractice = (a: LearnAct | PracticeAct): a is PracticeAct => (PRACTICE as readonly string[]).includes(a);

export function IntroRoom({ T, sound }: { T: IntroText; sound: IntroSound }) {
  const { locale } = useI18n();
  const [act, setAct] = useState<LearnAct | PracticeAct>("write");
  const [play, setPlay] = useState(0);
  const common = { T, sound };
  const body: Record<LearnAct | PracticeAct, () => ReactNode> = {
    write: () => <WritePad {...common} letters={DEMO_ROW} />,
    sound: () => <Sounds {...common} rows={[VOWELS, DEMO_ROW]} plus="k" />,
    words: () => <Words {...common} words={FIRST_WORDS} locale={locale} lead={T.firstWords} />,
    beats: () => <Beats {...common} />,
    greet: () => <Greetings {...common} />,
    quiz: () => <Guess {...common} letters={TEN} />,
    listen: () => <ListenPick {...common} letters={DEMO_ROW} />,
    arrange: () => <Arrange {...common} words={FIRST_WORDS} letters={TEN} locale={locale} />,
    cards: () => <Cards {...common} letters={TEN} words={FIRST_WORDS} locale={locale} none={T.cardsNone.lesson} />,
  };
  const group = (title: string, id: string, list: readonly (LearnAct | PracticeAct)[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={a === act}
            onClick={() => {
              sound.stop();
              setAct(a);
              setPlay(play + 1);
            }}
            data-testid={`intro-act-${a}`}
          >
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="im-room-title" data-testid="intro-room">
      <h2 id="im-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">{T.roomBody}</p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "im-g1", LEARN)}
          {group(T.practice, "im-g2", PRACTICE)}
        </div>
        <div className="km-work" key={`${act}${play}`} data-testid={`intro-work-${act}`}>
          {body[act]()}
          {isPractice(act) && (
            <Link href={introRoomHref({ room: "practice", drill: act })} className="km-real" data-testid="intro-real">
              {T.toClass[act]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
