"use client";

/**
 * "Belajar dan latihan di satu kelas" di halaman Daily Conversation Class (docs/116): contoh isi Smart Classroom dengan percakapan
 * telepon N4, tanpa papan hijau kedua. Hanya contoh, tidak disimpan. Latihan lengkapnya di tab Latihan kelas Choukai.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { Question } from "@/components/kanji/kanji-master-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { INTL_LOCALE } from "@/lib/i18n/auth-i18n";
import { choukaiRoomHref } from "@/lib/practice-links";
import { NumberDictation, PlayError, PlayTalk, QuickResponse, Shadow, TalkLines } from "./choukai-exercises";
import { CLOCK_ANSWER, CLOCKS, GAP, KEYWORD_ORDER, KEYWORDS, SAMPLE_QUESTIONS, TALKS } from "./choukai-master-data";
import type { Activity, ChoukaiMasterText } from "./choukai-master-text";
import { PlayButton, Wave, type VoicePlayer } from "./choukai-play";

const LEARN: Activity[] = ["listen", "keywords", "gap", "decision", "shadow"];
const PRACTICE: Activity[] = ["exam", "quick", "numbers", "card"];
/** Latihan asli tiap jenis di Smart Classroom. */
const REAL: Partial<Record<Activity, { drill: string; label: "realExam" | "realQuick" | "realNumbers" | "realCard" }>> = {
  exam: { drill: "exam", label: "realExam" },
  quick: { drill: "quick", label: "realQuick" },
  numbers: { drill: "numbers", label: "realNumbers" },
  card: { drill: "flashcard", label: "realCard" },
};
const PHONE = TALKS.phone;
type Common = { T: ChoukaiMasterText; player: VoicePlayer };

export function ChoukaiMasterRoom({ T, player }: Common) {
  const { locale } = useI18n();
  const [act, setAct] = useState<Activity>("decision");
  const [play, setPlay] = useState(0);
  const pick = (a: Activity) => {
    player.stop();
    setAct(a);
    setPlay((n) => n + 1);
  };
  const lines = T.talk.phone.lines;
  const body: Record<Activity, ReactNode> = {
    listen: <Listen T={T} player={player} />,
    keywords: <Keywords T={T} player={player} />,
    gap: <Gap T={T} player={player} />,
    decision: <Decision T={T} player={player} />,
    shadow: <Shadow T={T} player={player} talk={PHONE} translations={lines} />,
    exam: <Exam T={T} player={player} />,
    quick: <QuickResponse T={T} player={player} count={1} />,
    numbers: <NumberDictation T={T} player={player} locale={INTL_LOCALE[locale]} count={3} />,
    card: <Card T={T} player={player} />,
  };
  const real = REAL[act];
  const group = (title: string, id: string, list: Activity[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button key={a} type="button" aria-pressed={a === act} onClick={() => pick(a)} data-testid={`choukai-act-${a}`}>
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="cm-room-title" data-testid="choukai-room-demo">
      <h2 id="cm-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">{T.roomBody}</p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "cm-g1", LEARN)}
          {group(T.practice, "cm-g2", PRACTICE)}
        </div>
        <div className="km-work cm-work" key={`${act}${play}`} data-testid={`choukai-work-${act}`}>
          {body[act]}
          {real && (
            <Link href={choukaiRoomHref({ room: "practice", drill: real.drill })} className="km-real" data-testid="choukai-real">
              {T[real.label]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Listen({ T, player }: Common) {
  const [text, setText] = useState(false);
  return (
    <div className="cm-ex">
      <p>{T.listenAsk}</p>
      <TalkLines T={T} player={player} talk={PHONE} translations={T.talk.phone.lines} text={text} />
      <div className="cm-row">
        <PlayTalk T={T} player={player} talk={PHONE} />
        <button type="button" className="cm-btn" aria-pressed={text} onClick={() => setText(!text)} data-testid="choukai-demo-text">
          {text ? T.textOff : T.textOn}
        </button>
      </div>
      <PlayError T={T} player={player} />
    </div>
  );
}

function Keywords({ T, player }: Common) {
  const [held, setHeld] = useState<{ side: "word" | "meaning"; i: number } | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const pick = (side: "word" | "meaning", i: number) => {
    if (side === "word") player.toggle(`match-${i}`, [{ clip: KEYWORDS[i].clip }]);
    if (!held || held.side === side) return setHeld({ side, i });
    setHeld(null);
    if (held.i === i) setDone([...done, i]);
    else setMisses(misses + 1);
  };
  const tile = (side: "word" | "meaning", i: number, label: ReactNode) => (
    <button key={i} type="button" aria-pressed={held?.side === side && held.i === i} disabled={done.includes(i)} onClick={() => pick(side, i)} data-testid={`choukai-match-${side}-${i}`}>
      {label}
    </button>
  );
  return (
    <div>
      <p className="km-ask" aria-live="polite" data-testid="choukai-match-score">
        {fill(done.length === KEYWORDS.length ? T.matchDone : T.matchAsk, { a: done.length, b: misses })}
      </p>
      <div className="km-match">
        <div>{KEYWORDS.map((k, i) => tile("word", i, done.includes(i) ? <span lang="ja">{k.ja}</span> : fill(T.soundN, { n: i + 1 })))}</div>
        <div>{KEYWORD_ORDER.map((i) => tile("meaning", i, T.keywords[i]))}</div>
      </div>
      <PlayError T={T} player={player} />
    </div>
  );
}

function Gap({ T, player }: Common) {
  const [picked, setPicked] = useState<number | null>(null);
  const cut = { clip: GAP.clip };
  return (
    <div className="cm-ex">
      <p>{T.gapAsk}</p>
      <div className="cm-player">
        <PlayButton player={player} series="gap" cuts={[cut]} label={T.sound} labels={T} />
        <Wave player={player} cut={cut} />
      </div>
      <p className="cm-gap" lang="ja">
        {GAP.before}
        <u>{picked === null ? "　" : GAP.options[picked]}</u>
        {GAP.after}
      </p>
      <div className="cm-three" lang="ja">
        {GAP.options.map((o, i) => (
          <button key={o} type="button" className="cm-btn" aria-pressed={i === picked} onClick={() => setPicked(i)} data-testid={`choukai-gap-${i}`}>
            {o}
          </button>
        ))}
      </div>
      <p className="cm-say" aria-live="polite" data-testid="choukai-gap-say">
        {picked === null ? T.gapHint : T.gap[picked]}
      </p>
      <PlayError T={T} player={player} />
    </div>
  );
}

const hand = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `M60 60L${(60 + r * Math.sin(a)).toFixed(1)} ${(60 - r * Math.cos(a)).toFixed(1)}`;
};

function Decision({ T, player }: Common) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="cm-ex">
      <p className="cm-question">{T.decisionAsk}</p>
      <div className="cm-row">
        <PlayTalk T={T} player={player} talk={PHONE} />
      </div>
      <div className="cm-clocks">
        {CLOCKS.map((c, i) => (
          <button key={c.label} type="button" className={picked === i ? (i === CLOCK_ANSWER ? "is-right" : "is-wrong") : undefined} aria-pressed={i === picked} onClick={() => setPicked(i)} data-testid={`choukai-clock-${i}`}>
            <svg viewBox="0 0 120 120" aria-hidden fill="none" stroke="#111" strokeLinecap="round">
              <circle cx="60" cy="60" r="52" strokeWidth="5" />
              <path d="M60 16v7M60 97v7M16 60h7M97 60h7" strokeWidth="4" />
              <path d={hand(c.hour, 26)} strokeWidth="7" />
              <path d={hand(c.minute, 40)} strokeWidth="5" />
            </svg>
            <b>{c.label}</b>
          </button>
        ))}
      </div>
      <p className="cm-say" aria-live="polite" data-testid="choukai-clock-say">
        {picked === null ? T.decisionHint : T.decision[picked]}
      </p>
      <PlayError T={T} player={player} />
    </div>
  );
}

function Exam({ T, player }: Common) {
  const [at, setAt] = useState(0);
  const q = SAMPLE_QUESTIONS[at];
  const cut = { clip: q.clip };
  return (
    <div className="km-exam">
      <div className="km-exam-tabs" role="group" aria-label={T.pickExam}>
        {SAMPLE_QUESTIONS.map((x, i) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={i === at}
            onClick={() => {
              player.stop();
              setAt(i);
            }}
            data-testid={`choukai-sample-level-${x.id}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <Question
        key={q.id}
        no={fill(T.sample, { l: q.label })}
        ask={T.sampleAsk}
        text={
          <span className="cm-sample">
            <span className="cm-player">
              <PlayButton player={player} series={q.clip} cuts={[cut]} label={T.sound} labels={T} testId="choukai-sample-play" />
              <Wave player={player} cut={cut} />
            </span>
            <span lang="ja">{q.ask}</span>
          </span>
        }
        options={q.options}
        lang="ja"
        answer={q.answer}
        why={T.whySample[q.id]}
        T={T}
        prefix="choukai"
      />
      <PlayError T={T} player={player} />
    </div>
  );
}

function Card({ T, player }: Common) {
  const [flipped, setFlipped] = useState(false);
  const cut = { clip: "f0" as const };
  return (
    <div className="km-cards cm-ex">
      <p>{T.cardAsk}</p>
      <div className="cm-player">
        <PlayButton player={player} series="f0" cuts={[cut]} label={T.word} labels={T} />
        <Wave player={player} cut={cut} />
      </div>
      <button type="button" className="km-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="choukai-card">
        {flipped ? (
          <>
            <span className="km-huge cm-card-word" lang="ja">
              間に合う
            </span>
            <b>{T.cardMeaning}</b>
          </>
        ) : (
          <b>{T.cardFlip}</b>
        )}
      </button>
      <div className="km-grades">
        {T.grades.map((g) => (
          <button key={g} type="button" onClick={() => setFlipped(false)}>
            {g}
          </button>
        ))}
      </div>
      <PlayError T={T} player={player} />
    </div>
  );
}
