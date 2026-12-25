"use client";

/**
 * "Belajar dan latihan di satu kelas" di halaman Reading Master Class (docs/115): contoh isi Smart Classroom dengan satu
 * cerita N4, tanpa papan hijau kedua. Hanya contoh, tidak disimpan. Aslinya di /practice/reading/class.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { Question } from "@/components/kanji/kanji-master-room";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { speakJa } from "@/lib/speech";
import { SpeedReader } from "./reading-drills";
import { mixed, say, textOf, translate } from "./reading-lessons";
import { CARD, SAMPLE_EXAMS, STORY } from "./reading-master-data";
import type { Activity, ReadingMasterText } from "./reading-master-text";
import { GistStep, OrderStep, PointStep, ReadStep } from "./reading-steps";
import "./reading-steps.css";

const LEARN: Activity[] = ["read", "words", "point", "order", "gist"];
const PRACTICE: Activity[] = ["exam", "speed", "quiz", "card"];
/** Latihan asli tiap jenis di Smart Classroom. */
const REAL: Partial<Record<Activity, string>> = { exam: "exam", speed: "speed", quiz: "quiz", card: "flashcard" };

type Props = { T: ReadingMasterText; locale: AuthLocale };

export function ReadingMasterRoom({ T, locale }: Props) {
  const [act, setAct] = useState<Activity>("point");
  const [play, setPlay] = useState(0);
  const pick = (a: Activity) => {
    setAct(a);
    setPlay((n) => n + 1);
  };
  const step = { T, locale, lesson: STORY, prefix: "reading" };
  const quiz = STORY.quiz[0];
  const body: Record<Activity, ReactNode> = {
    read: <ReadStep {...step} speak={speakJa} />,
    words: <Words T={T} locale={locale} />,
    point: <PointStep {...step} />,
    order: <OrderStep {...step} />,
    gist: <GistStep {...step} />,
    exam: <Exam T={T} />,
    speed: <SpeedReader lines={textOf(STORY)} T={T} className="jh-btn is-black km-btn" />,
    quiz: <Question no={T.quizNo} ask="" text={<Passage text={textOf(STORY).join("")} ask={quiz.ask} />} options={quiz.options} lang="ja" answer={quiz.answer} why={say(quiz.why, locale)} T={T} prefix="reading" />,
    card: <Card T={T} />,
  };
  const group = (title: string, id: string, list: Activity[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button key={a} type="button" aria-pressed={a === act} onClick={() => pick(a)} data-testid={`reading-act-${a}`}>
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="rm-room-title" data-testid="reading-room-demo">
      <h2 id="rm-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">{T.roomBody}</p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "rm-g1", LEARN)}
          {group(T.practice, "rm-g2", PRACTICE)}
        </div>
        <div className="km-work" key={`${act}${play}`} data-testid={`reading-work-${act}`}>
          {body[act]}
          {REAL[act] && (
            <Link href={`/practice/reading/class?room=practice&drill=${REAL[act]}`} className="km-real" data-testid="reading-real">
              {T.real[act]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

const Passage = ({ text, ask }: { text: string; ask: string }) => (
  <span lang="ja" className="rm-question">
    <span className="rd-passage">{text}</span>
    <b>{ask}</b>
  </span>
);

function Words({ T, locale }: Props) {
  const [held, setHeld] = useState<{ side: "word" | "meaning"; i: number } | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const pick = (side: "word" | "meaning", i: number) => {
    if (!held || held.side === side) return setHeld({ side, i });
    setHeld(null);
    if (held.i === i) setDone([...done, i]);
    else setMisses(misses + 1);
  };
  const tile = (side: "word" | "meaning", i: number, label: ReactNode) => (
    <button key={i} type="button" aria-pressed={held?.side === side && held.i === i} disabled={done.includes(i)} onClick={() => pick(side, i)} data-testid={`reading-match-${side}-${i}`}>
      {label}
    </button>
  );
  const { words } = STORY;
  return (
    <div>
      <p className="km-ask" aria-live="polite" data-testid="reading-match-score">
        {fill(done.length === words.length ? T.matchDone : T.matchAsk, { a: done.length, b: misses })}
      </p>
      <div className="km-match">
        <div>{words.map(([word], i) => tile("word", i, <span lang="ja">{word}</span>))}</div>
        <div>{mixed(words.length, STORY.id).map((i) => tile("meaning", i, translate([words[i][2], words[i][3]], locale)))}</div>
      </div>
    </div>
  );
}

function Exam({ T }: { T: ReadingMasterText }) {
  const [at, setAt] = useState(0);
  const q = SAMPLE_EXAMS[at];
  return (
    <div className="km-exam">
      <div className="km-exam-tabs" role="group" aria-label={T.pickExam}>
        {SAMPLE_EXAMS.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)} data-testid={`reading-sample-level-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      <Question key={q.id} no={fill(T.sample, { l: q.label })} ask="" text={<Passage text={q.text} ask={q.ask} />} options={q.options} lang="ja" answer={q.answer} why={T.why[q.id]} T={T} prefix="reading" />
    </div>
  );
}

function Card({ T }: { T: ReadingMasterText }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="km-cards">
      <p className="km-ask">{T.cardAsk}</p>
      <button type="button" className="km-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="reading-card">
        {flipped ? (
          <>
            <b>{T.cardBack}</b>
            <span lang="ja">{CARD.reading}</span>
          </>
        ) : (
          <span className="km-huge vm-huge" lang="ja">
            {CARD.word}
          </span>
        )}
      </button>
      <div className="km-grades">
        {T.grades.map((g) => (
          <button key={g} type="button" onClick={() => setFlipped(false)}>
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
