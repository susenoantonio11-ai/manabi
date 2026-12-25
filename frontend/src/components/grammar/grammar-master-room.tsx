"use client";

/**
 * "Belajar dan latihan di satu kelas" di halaman Grammar Master Class (docs/113): contoh isi Smart Classroom dengan pola
 * 〜てはいけません, tanpa papan hijau kedua. Hanya contoh, tidak disimpan. Latihan aslinya di tab Latihan (/grammar/learn).
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { Question } from "@/components/kanji/kanji-master-room";
import { BUILT, DRILL_SAMPLE, EXAMPLES, FORM_SAMPLE, MATCH, MATCH_ORDER, SAMPLE_PATTERN, SAMPLE_QUESTIONS, TE_TABLE, TILES } from "./grammar-master-data";
import type { Activity, GrammarMasterText } from "./grammar-master-text";

const LEARN: Activity[] = ["meaning", "form", "examples", "difference", "build"];
const PRACTICE: Activity[] = ["exam", "quiz", "drill", "card"];
/** Latihan asli tiap jenis di Smart Classroom. */
const REAL: Partial<Record<Activity, { drill: string; label: "realExam" | "realQuiz" | "realDrill" | "realCard" }>> = {
  exam: { drill: "exam", label: "realExam" },
  quiz: { drill: "form", label: "realQuiz" },
  drill: { drill: "pattern", label: "realDrill" },
  card: { drill: "flashcard", label: "realCard" },
};
const blank = (before: string, after: string) => (
  <span lang="ja">
    {before}
    <b>（　　）</b>
    {after}
  </span>
);

export function GrammarMasterRoom({ T }: { T: GrammarMasterText }) {
  const [act, setAct] = useState<Activity>("build");
  const [play, setPlay] = useState(0);
  const pick = (a: Activity) => {
    setAct(a);
    setPlay((n) => n + 1);
  };
  const body: Record<Activity, ReactNode> = {
    meaning: (
      <div className="gm-meaning">
        <p lang="ja">{SAMPLE_PATTERN}</p>
        <p className="km-big">{T.meaning}</p>
        <p>{T.meaningBody}</p>
        <button type="button" className="jh-btn is-black km-btn" onClick={() => pick("build")}>
          {T.tryBuild}
        </button>
      </div>
    ),
    form: <Formation T={T} />,
    examples: <Examples T={T} />,
    difference: <Match T={T} />,
    build: <Build T={T} />,
    exam: <Exam T={T} />,
    quiz: (
      <Question
        no={T.quizNo}
        ask={fill(T.askForm, { f: "て" })}
        text={
          <span className="km-huge" lang="ja">
            {FORM_SAMPLE.verb}
          </span>
        }
        options={FORM_SAMPLE.options}
        lang="ja"
        answer={FORM_SAMPLE.answer}
        why={T.quizWhy}
        T={T}
        prefix="grammar"
      />
    ),
    drill: (
      <Question
        no={T.drillNo}
        ask={T.askBlank}
        text={blank(DRILL_SAMPLE.before, DRILL_SAMPLE.after)}
        options={DRILL_SAMPLE.options}
        lang="ja"
        answer={DRILL_SAMPLE.answer}
        why={T.drillWhy}
        T={T}
        prefix="grammar"
      />
    ),
    card: <Card T={T} />,
  };
  const real = REAL[act];
  const group = (title: string, id: string, list: Activity[]) => (
    <div role="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      <div className={`km-acts is-${list.length}`}>
        {list.map((a) => (
          <button key={a} type="button" aria-pressed={a === act} onClick={() => pick(a)} data-testid={`grammar-act-${a}`}>
            {T.act[a]}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="ruang" className="jh-sec" aria-labelledby="gm-room-title" data-testid="grammar-room-demo">
      <h2 id="gm-room-title" className="jh-serif jh-h2">
        {T.roomTitle}
      </h2>
      <p className="km-room-lead">
        {T.roomBody[0]}{" "}
        <b className="gm-nowrap" lang="ja">
          {SAMPLE_PATTERN}
        </b>
        {T.roomBody[1]}
      </p>
      <div className="km-room">
        <div className="km-list">
          {group(T.learn, "gm-g1", LEARN)}
          {group(T.practice, "gm-g2", PRACTICE)}
        </div>
        <div className="km-work" key={`${act}${play}`} data-testid={`grammar-work-${act}`}>
          {body[act]}
          {real && (
            <Link href={`/grammar/learn?room=practice&drill=${real.drill}`} className="km-real" data-testid="grammar-real">
              {T[real.label]}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function Formation({ T }: { T: GrammarMasterText }) {
  return (
    <div>
      <p className="gm-formula" lang="ja">
        <span className="is-verb">動詞 て形</span>＋<span>は</span>＋<span>いけません</span>
      </p>
      <table className="gm-table">
        <thead>
          <tr>
            <th scope="col">{T.table[0]}</th>
            <th scope="col">
              {T.table[1]} <span lang="ja">て</span>
            </th>
            <th scope="col">{T.table[2]}</th>
          </tr>
        </thead>
        <tbody lang="ja">
          {TE_TABLE.map(([verb, te]) => (
            <tr key={verb}>
              <td>{verb}</td>
              <td>{te}</td>
              <td>{te}はいけません</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Examples({ T }: { T: GrammarMasterText }) {
  const [open, setOpen] = useState<number[]>([]);
  return (
    <div>
      <p className="km-ask">{T.examplesAsk}</p>
      <div className="gm-examples">
        {EXAMPLES.map((ja, i) => {
          const on = open.includes(i);
          return (
            <button key={ja} type="button" aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== i) : [...open, i])}>
              <span lang="ja">{ja}</span>
              <span>{on ? T.examples[i] : T.flip}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Match({ T }: { T: GrammarMasterText }) {
  const [held, setHeld] = useState<{ side: "pattern" | "meaning"; i: number } | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const pick = (side: "pattern" | "meaning", i: number) => {
    if (!held || held.side === side) return setHeld({ side, i });
    setHeld(null);
    if (held.i === i) setDone([...done, i]);
    else setMisses(misses + 1);
  };
  const tile = (side: "pattern" | "meaning", i: number, label: ReactNode) => (
    <button key={i} type="button" aria-pressed={held?.side === side && held.i === i} disabled={done.includes(i)} onClick={() => pick(side, i)} data-testid={`grammar-match-${side}-${i}`}>
      {label}
    </button>
  );
  return (
    <div>
      <p className="km-ask" aria-live="polite" data-testid="grammar-match-score">
        {fill(done.length === MATCH.length ? T.matchDone : T.matchAsk, { a: done.length, b: misses })}
      </p>
      <div className="km-match gm-match">
        <div>{MATCH.map((p, i) => tile("pattern", i, <span lang="ja">{p}</span>))}</div>
        <div>{MATCH_ORDER.map((i) => tile("meaning", i, T.match[i]))}</div>
      </div>
    </div>
  );
}

function Build({ T }: { T: GrammarMasterText }) {
  const [used, setUsed] = useState<number[]>([]);
  const text = used.map((i) => TILES[i]).join("");
  const full = used.length === TILES.length;
  return (
    <div>
      <p className="km-big">{T.buildSentence}</p>
      <p className="km-ask gm-build-ask">{T.buildAsk}</p>
      <div className="gm-line" lang="ja" data-testid="grammar-build-line">
        {used.map((i) => (
          <button key={i} type="button" onClick={() => setUsed(used.filter((x) => x !== i))}>
            {TILES[i]}
          </button>
        ))}
      </div>
      <div className="gm-tiles" lang="ja">
        {TILES.map((x, i) => (
          <button key={x} type="button" disabled={used.includes(i)} onClick={() => setUsed([...used, i])} data-testid={`grammar-tile-${i}`}>
            {x}
          </button>
        ))}
      </div>
      <div className="gm-build-foot">
        <button type="button" className="jh-btn km-btn" onClick={() => setUsed([])}>
          {T.again}
        </button>
        <p aria-live="polite" data-testid="grammar-build-result">
          {full ? (
            BUILT.includes(text) ? (
              <>
                <b>{T.buildRight}</b> <span lang="ja">{text}。</span>
              </>
            ) : (
              T.buildWrong
            )
          ) : used.length ? (
            T.buildUndo
          ) : null}
        </p>
      </div>
    </div>
  );
}

function Exam({ T }: { T: GrammarMasterText }) {
  const [at, setAt] = useState(0);
  const q = SAMPLE_QUESTIONS[at];
  return (
    <div className="km-exam">
      <div className="km-exam-tabs" role="group" aria-label={T.pickExam}>
        {SAMPLE_QUESTIONS.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)} data-testid={`grammar-sample-level-${x.id}`}>
            {x.label}
          </button>
        ))}
      </div>
      <Question key={q.id} no={fill(T.sample, { l: q.label })} ask={T.askBlank} text={blank(q.before, q.after)} options={q.options} lang="ja" answer={q.answer} why={T.why[q.id]} T={T} prefix="grammar" />
    </div>
  );
}

function Card({ T }: { T: GrammarMasterText }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="km-cards">
      <p className="km-ask">{T.cardAsk}</p>
      <button type="button" className="km-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="grammar-card">
        {flipped ? (
          <>
            <b>{T.meaning}</b>
            <span lang="ja">撮ってはいけません</span>
          </>
        ) : (
          <span className="km-huge gm-card-front" lang="ja">
            {SAMPLE_PATTERN}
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
