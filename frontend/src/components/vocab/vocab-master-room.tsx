"use client";

/**
 * "Belajar dan latihan di satu kelas" di halaman Vocabulary Master Class (docs/114): contoh isi Smart Classroom dengan kata
 * 予約, tanpa papan hijau kedua. Hanya contoh, tidak disimpan. Latihan aslinya di tab Latihan (/vocabulary/learn).
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { Question } from "@/components/kanji/kanji-master-room";
import { speakJa } from "@/lib/speech";
import { MATCH, MATCH_ORDER, MEANING_SAMPLE, PARTNERS, READING_SAMPLE, SAMPLE, SAMPLE_QUESTIONS, SENTENCES } from "./vocab-master-data";
import type { Activity, VocabMasterText } from "./vocab-master-text";

const LEARN: Activity[] = ["meaning", "parts", "sentences", "similar", "partners"];
const PRACTICE: Activity[] = ["exam", "reading", "quiz", "card"];
/** Latihan asli tiap jenis di Smart Classroom. */
const REAL: Partial<Record<Activity, string>> = { exam: "exam", reading: "reading", quiz: "meaning", card: "flashcard" };
const huge = (text: string) => (
  <span className="km-huge vm-huge" lang="ja">
    {text}
  </span>
);

export function VocabMasterRoom({ T }: { T: VocabMasterText }) {
  const [act, setAct] = useState<Activity>("partners");
  const [play, setPlay] = useState(0);
  const pick = (a: Activity) => {
    setAct(a);
    setPlay((n) => n + 1);
  };
  const body: Record<Activity, ReactNode> = {
    meaning: (
      <div className="vm-word">
        <p lang="ja">{SAMPLE.word}</p>
        <p lang="ja">{SAMPLE.kana}</p>
        <p className="km-big">{T.meaning}</p>
        <p>{T.meaningBody}</p>
        <div className="jh-row">
          <button type="button" className="jh-btn is-black km-btn" onClick={() => speakJa(SAMPLE.word)}>
            {T.listen}
          </button>
          <button type="button" className="jh-btn km-btn" onClick={() => pick("partners")}>
            {T.tryPartners}
          </button>
        </div>
      </div>
    ),
    parts: (
      <div>
        <div className="vm-origin">
          {[...SAMPLE.parts, SAMPLE.word].map((x, i) => (
            <div key={x}>
              {i > 0 && <i aria-hidden>{i === 1 ? "＋" : "＝"}</i>}
              <p>
                <b lang="ja">{i === 2 ? <mark>{x}</mark> : x}</b>
                <span>{T.parts[i]}</span>
              </p>
            </div>
          ))}
        </div>
        <p className="vm-origin-body">
          {T.partsBody[0]} <span lang="ja">{SAMPLE.near[0]}</span> {T.partsBody[1]} <span lang="ja">{SAMPLE.near[1]}</span> {T.partsBody[2]}
        </p>
      </div>
    ),
    sentences: <Sentences T={T} />,
    similar: <Similar T={T} />,
    partners: <Partners T={T} />,
    exam: <Exam T={T} />,
    reading: <Question no={T.readingNo} ask={T.askReading} text={huge(READING_SAMPLE.word)} options={READING_SAMPLE.options} lang="ja" answer={READING_SAMPLE.answer} why={T.readingWhy} T={T} prefix="vocabulary" />,
    quiz: <Question no={T.meaningNo} ask={T.askObject} text={huge(MEANING_SAMPLE.word)} options={T.objects} answer={MEANING_SAMPLE.answer} why={T.meaningWhy} T={T} prefix="vocabulary" />,
    card: <Card T={T} />,
  };
  const group = (title: string, id: string, list: Activity[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button key={a} type="button" aria-pressed={a === act} onClick={() => pick(a)} data-testid={`vocabulary-act-${a}`}>
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="vm-room-title" data-testid="vocabulary-room-demo">
      <h2 id="vm-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">
        {T.roomBody[0]}{" "}
        <b className="gm-nowrap" lang="ja">
          {SAMPLE.word}
        </b>
        {T.roomBody[1]}
      </p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "vm-g1", LEARN)}
          {group(T.practice, "vm-g2", PRACTICE)}
        </div>
        <div className="km-work vm-work" key={`${act}${play}`} data-testid={`vocabulary-work-${act}`}>
          {body[act]}
          {REAL[act] && (
            <Link href={`/vocabulary/learn?room=practice&drill=${REAL[act]}`} className="km-real" data-testid="vocabulary-real">
              {T.real[act]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Sentences({ T }: { T: VocabMasterText }) {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <div>
      <p className="km-ask">{T.guess}</p>
      <div className="gm-examples">
        {SENTENCES.map((ja, i) => {
          const on = open.includes(i);
          return (
            <button key={ja} type="button" aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])} data-testid={`vocabulary-sentence-${i}`}>
              <span lang="ja">{ja}</span>
              <span>{on ? T.sentences[i] : T.flip}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Similar({ T }: { T: VocabMasterText }) {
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
    <button key={i} type="button" aria-pressed={held?.side === side && held.i === i} disabled={done.includes(i)} onClick={() => pick(side, i)} data-testid={`vocabulary-similar-${side}-${i}`}>
      {label}
    </button>
  );
  return (
    <div>
      <p className="km-ask" aria-live="polite" data-testid="vocabulary-similar-score">
        {fill(done.length === MATCH.length ? T.matchDone : T.matchAsk, { a: done.length, b: misses })}
      </p>
      <div className="km-match">
        <div>{MATCH.map((w, i) => tile("word", i, <span lang="ja">{w}</span>))}</div>
        <div>{MATCH_ORDER.map((i) => tile("meaning", i, T.match[i]))}</div>
      </div>
    </div>
  );
}

function Partners({ T }: { T: VocabMasterText }) {
  const [tried, setTried] = useState<number[]>([]);
  const last = tried.length ? PARTNERS[tried[tried.length - 1]] : null;
  const found = tried.filter((i) => PARTNERS[i].partner !== null).length;
  return (
    <div>
      <p className="vm-blank" lang="ja">
        {SAMPLE.word}を<span aria-hidden />
      </p>
      <p className="vm-partners-ask">
        {T.partnersAsk[0]} <span lang="ja">{SAMPLE.word}</span>
        {T.partnersAsk[1]}
      </p>
      <div className="vm-partners" lang="ja">
        {PARTNERS.map((p, i) => {
          const on = tried.includes(i);
          return (
            <button key={p.verb} type="button" aria-pressed={on} className={on ? (p.partner !== null ? "is-yes" : "is-no") : undefined} onClick={() => setTried([...tried.filter((x) => x !== i), i])} data-testid={`vocabulary-partner-${i}`}>
              {p.verb}
            </button>
          );
        })}
      </div>
      <div className="gm-build-foot">
        <button type="button" className="jh-btn km-btn" onClick={() => setTried([])}>
          {T.again}
        </button>
        <p aria-live="polite" data-testid="vocabulary-partner-result">
          {last && (last.partner !== null ? fill(T.partnerYes, { a: `${SAMPLE.word}を${last.verb}`, b: T.partners[last.partner] }) : fill(T.partnerNo, { a: SAMPLE.word, b: last.verb }))}{" "}
          {found === T.partners.length ? T.partnerAll : fill(T.partnerFound, { a: found })}
        </p>
      </div>
    </div>
  );
}

function Exam({ T }: { T: VocabMasterText }) {
  const [at, setAt] = useState(0);
  const q = SAMPLE_QUESTIONS[at];
  return (
    <div className="km-exam">
      <div className="km-exam-tabs" role="group" aria-label={T.pickExam}>
        {SAMPLE_QUESTIONS.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)} data-testid={`vocabulary-sample-level-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      <Question
        key={q.id}
        no={fill(T.sample, { l: q.label })}
        ask={q.after ? T.askBlank : T.askRead}
        text={
          <span lang="ja">
            {q.before}
            {q.after && <b>（　　）</b>}
            {q.after}
          </span>
        }
        options={q.options}
        lang="ja"
        answer={q.answer}
        why={T.why[q.id]}
        T={T}
        prefix="vocabulary"
      />
    </div>
  );
}

function Card({ T }: { T: VocabMasterText }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="km-cards">
      <p className="km-ask">{T.cardAsk}</p>
      <button type="button" className="km-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="vocabulary-card">
        {flipped ? (
          <>
            <b>{T.cardBack}</b>
            <span lang="ja">{SAMPLE.kana}</span>
          </>
        ) : (
          huge(SAMPLE.word)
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
