"use client";

/**
 * "Belajar dan latihan di satu kelas" di halaman Kanji Master Class (docs/112): contoh isi Smart Classroom dengan kanji 休,
 * tanpa papan hijau kedua (user 2026-12-25). Hanya contoh, tidak disimpan. Latihan aslinya di tab Latihan (/kanji/learn).
 */
import { SourceLink } from "@/components/sources/source-link";
import Link from "next/link";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { MATCH, MATCH_ORDER, ROOTS, SAMPLE_QUESTIONS, WORDS } from "./kanji-master-data";
import type { Activity, KanjiMasterText } from "./kanji-master-text";
import { AnimatedStrokes, Guides, judgeStroke, strokeEnds, StrokePaths, useStrokes, type Point } from "./kanji-strokes";

const CHAR = "休";
const LEARN: Activity[] = ["look", "write", "origin", "words", "match"];
const PRACTICE: Activity[] = ["exam", "quiz", "card", "hand"];
/** Latihan asli tiap jenis di Smart Classroom. */
const REAL: Partial<Record<Activity, { query: string; label: "realExam" | "realQuiz" | "realCard" | "realHand" }>> = {
  exam: { query: "drill=exam", label: "realExam" },
  quiz: { query: "drill=quiz", label: "realQuiz" },
  card: { query: "drill=flashcard&source=new", label: "realCard" },
  hand: { query: "drill=writing", label: "realHand" },
};

export function KanjiMasterRoom({ T }: { T: KanjiMasterText }) {
  const [act, setAct] = useState<Activity>("write");
  const [play, setPlay] = useState(0);
  const strokes = useStrokes([CHAR])[CHAR];
  const pick = (a: Activity) => {
    setAct(a);
    setPlay((n) => n + 1);
  };
  const body: Record<Activity, ReactNode> = {
    look: (
      <div className="km-pair">
        <div className="km-sheet">
          <AnimatedStrokes paths={strokes} label={fill(T.strokeOrder, { c: CHAR })} />
        </div>
        <div>
          <p className="km-big">{T.rest}</p>
          <dl className="km-readings" lang="ja">
            <dt>音</dt>
            <dd>キュウ</dd>
            <dt>訓</dt>
            <dd>やすむ</dd>
          </dl>
          <button type="button" className="jh-btn is-black km-btn" onClick={() => pick("write")}>
            {T.tryWrite}
          </button>
        </div>
      </div>
    ),
    write: <Writing T={T} paths={strokes} guided />,
    origin: (
      <div className="km-origin">
        <p lang="ja">
          人<span>＋</span>木<span>＝</span>休
        </p>
        <p>{T.originLine}</p>
        <small>
          <SourceLink to="wiktionary" />
        </small>
      </div>
    ),
    words: <Words T={T} />,
    match: <Match T={T} />,
    exam: <Exam T={T} />,
    quiz: (
      <Question
        no={T.quizNo}
        ask={T.askMeaning}
        text={
          <span className="km-huge" lang="ja">
            {CHAR}
          </span>
        }
        options={T.quizOptions}
        answer={2}
        why={T.quizWhy}
        T={T}
      />
    ),
    card: <Cards T={T} />,
    hand: <Writing T={T} paths={strokes} guided={false} />,
  };
  const real = REAL[act];
  const group = (title: string, id: string, list: Activity[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button key={a} type="button" aria-pressed={a === act} onClick={() => pick(a)} data-testid={`kanji-act-${a}`}>
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="km-room-title" data-testid="kanji-room-demo">
      <h2 id="km-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">{T.roomBody}</p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "km-g1", LEARN)}
          {group(T.practice, "km-g2", PRACTICE)}
        </div>
        <div className="km-work" key={`${act}${play}`} data-testid={`kanji-work-${act}`}>
          {body[act]}
          {real && (
            <Link href={`/kanji/learn?room=practice&${real.query}`} className="km-real" data-testid="kanji-real">
              {T[real.label]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Writing({ T, paths, guided }: { T: KanjiMasterText; paths: string[] | null | undefined; guided: boolean }) {
  const [done, setDone] = useState(0);
  // Titiknya dicatat di ref karena beberapa gerakan jari bisa datang sebelum gambar diperbarui
  const points = useRef<Point[]>([]);
  const [ink, setInk] = useState<Point[]>([]);
  const [verdict, setVerdict] = useState<"right" | "reversed" | "wrong" | null>(null);
  if (paths === null) return <p>{T.noStrokes}</p>;
  if (!paths) return null;
  const finished = done >= paths.length;
  const at = (e: PointerEvent<SVGSVGElement>): Point => {
    const b = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 109, ((e.clientY - b.top) / b.height) * 109];
  };
  const draw = (next: Point[]) => {
    points.current = next;
    setInk(next);
  };
  const lift = () => {
    const drawn = points.current;
    draw([]);
    if (drawn.length < 3 || finished) return;
    const v = judgeStroke(drawn, paths[done]);
    setVerdict(v);
    if (v === "right") setDone(done + 1);
  };
  const step = (n: number) => {
    setDone(n);
    setVerdict(null);
  };
  const H = T.hint;
  const start = guided ? H.guide : H.free;
  const message = finished ? (guided ? H.done : H.doneFree) : verdict === null ? start : verdict === "wrong" ? (guided ? H.wrong : H.wrongFree) : H[verdict];
  const dot = guided && !finished ? strokeEnds(paths[done])[0] : null;
  return (
    <div className="km-pair">
      <svg
        className="km-sheet is-paper"
        viewBox="0 0 109 109"
        role="img"
        aria-label={T.paper}
        onPointerDown={(e) => {
          if (finished) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draw([at(e)]);
        }}
        onPointerMove={(e) => {
          if (points.current.length) draw([...points.current, at(e)]);
        }}
        onPointerUp={lift}
        onPointerCancel={() => draw([])}
        data-testid="kanji-paper"
      >
        <Guides />
        {/* Goresan yang belum ditulis digambar dulu, supaya tidak menutupi yang sudah jadi */}
        {guided && <StrokePaths paths={paths.slice(done)} color={() => "#d3d3d3"} />}
        <StrokePaths paths={paths.slice(0, done)} />
        {dot && <circle cx={dot[0]} cy={dot[1]} r={3.4} fill="#c71925" />}
        {ink.length > 1 && <path className="km-stroke" d={`M${ink.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L")}`} stroke="#c71925" strokeWidth={4} />}
      </svg>
      <div>
        <p className="km-step" aria-live="polite" data-testid="kanji-stroke-step">
          {finished ? T.written : fill(T.strokeN, { n: done + 1, total: paths.length })}
        </p>
        <p className="km-hint" aria-live="polite" data-testid="kanji-stroke-hint">
          {message}
        </p>
        <div className="jh-row">
          {!finished && (
            <button type="button" className="jh-btn km-btn" onClick={() => step(done + 1)}>
              {T.show}
            </button>
          )}
          <button type="button" className="jh-btn km-btn" onClick={() => step(0)}>
            {T.again}
          </button>
        </div>
      </div>
    </div>
  );
}

function Words({ T }: { T: KanjiMasterText }) {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <div>
      <p className="km-ask">{T.wordsAsk}</p>
      <div className="km-words">
        {WORDS.map(([word, reading], i) => {
          const on = open.includes(i);
          return (
            <button key={word} type="button" aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])}>
              <span lang="ja">{on ? reading : word}</span>
              <span>{on ? T.words[i] : T.flip}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Match({ T }: { T: KanjiMasterText }) {
  const [held, setHeld] = useState<{ side: "kanji" | "meaning"; i: number } | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const tree = ROOTS[0].kanji.map((x) => x.char);
  const pick = (side: "kanji" | "meaning", i: number) => {
    if (!held || held.side === side) return setHeld({ side, i });
    setHeld(null);
    if (held.i === i) setDone([...done, i]);
    else setMisses(misses + 1);
  };
  const tile = (side: "kanji" | "meaning", i: number, label: ReactNode) => (
    <button key={i} type="button" aria-pressed={held?.side === side && held.i === i} disabled={done.includes(i)} onClick={() => pick(side, i)} data-testid={`kanji-match-${side}-${i}`}>
      {label}
    </button>
  );
  return (
    <div>
      <p className="km-ask" aria-live="polite" data-testid="kanji-match-score">
        {fill(done.length === MATCH.length ? T.matchDone : T.matchAsk, { a: done.length, b: misses })}
      </p>
      <div className="km-match">
        <div>{MATCH.map((c, i) => tile("kanji", i, <span lang="ja">{c}</span>))}</div>
        <div>{MATCH_ORDER.map((i) => tile("meaning", i, T.roots[0].kanji[tree.indexOf(MATCH[i])][0]))}</div>
      </div>
    </div>
  );
}

type QuestionText = { pickAnswer: string; right: string; wrong: string };
/** Soal contoh dengan pembahasan, dipakai juga di Grammar Master Class. */
export function Question({ no, ask, text, options, lang, answer, why, T, prefix = "kanji" }: { no: string; ask: string; text: ReactNode; options: string[]; lang?: string; answer: number; why: string; T: QuestionText; prefix?: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="km-question">
      <small>{no}</small>
      <p className="km-ask">{ask}</p>
      <p className="km-sentence">{text}</p>
      <div className="km-options">
        {options.map((o, i) => (
          <button key={o} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)} data-testid={`${prefix}-sample-${i}`}>
            <b>{i + 1}</b>
            <span lang={lang}>{o}</span>
          </button>
        ))}
      </div>
      <p className="km-why" aria-live="polite" data-testid={`${prefix}-sample-why`}>
        {picked === null ? (
          T.pickAnswer
        ) : (
          <>
            <b>{picked === answer ? T.right : fill(T.wrong, { a: options[answer] })}</b> {why}
          </>
        )}
      </p>
    </div>
  );
}

function Exam({ T }: { T: KanjiMasterText }) {
  const [at, setAt] = useState(0);
  const q = SAMPLE_QUESTIONS[at];
  const sign = !q.options;
  return (
    <div className="km-exam">
      <div className="km-exam-tabs" role="group" aria-label={T.pickExam}>
        {SAMPLE_QUESTIONS.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)} data-testid={`kanji-sample-level-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      <Question
        key={q.id}
        no={sign ? T.sampleJft : fill(T.sample, { l: q.label })}
        ask={sign ? T.askSign : T.askReading}
        text={
          <span lang="ja">
            {q.before}
            {sign ? <span className="km-sign">{q.mark}</span> : <u>{q.mark}</u>}
            {q.after}
          </span>
        }
        options={q.options ?? T.signOptions}
        lang={sign ? undefined : "ja"}
        answer={q.answer}
        why={T.why[q.id]}
        T={T}
      />
    </div>
  );
}

function Cards({ T }: { T: KanjiMasterText }) {
  const cards = ROOTS[0].kanji;
  const [i, setI] = useState(cards.length - 1);
  const [flipped, setFlipped] = useState(false);
  const n = (i + 1) % cards.length;
  return (
    <div className="km-cards">
      <p className="km-ask">
        {T.cardAsk} <small>{fill(T.cardOf, { n: n + 1, total: cards.length })}</small>
      </p>
      <button type="button" className="km-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="kanji-card">
        {flipped ? (
          <>
            <b>{T.roots[0].kanji[i][0]}</b>
            <span lang="ja">{cards[i].reading}</span>
          </>
        ) : (
          <span className="km-huge" lang="ja">
            {cards[i].char}
          </span>
        )}
      </button>
      <div className="km-grades">
        {T.grades.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              setI(n);
              setFlipped(false);
            }}
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );
}
