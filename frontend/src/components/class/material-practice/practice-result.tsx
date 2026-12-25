"use client";

/** Hasil latihan per materi (docs/128): kertas latihannya diberi tanda guru Jepang, lalu yang belum tepat bisa dilihat dan diulang. */
import Link from "next/link";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ClassPracticeContext } from "@/components/class/class-lesson";
import { fill } from "@/components/course/jlpt-text";
import type { Mark } from "./practice-run";
import { Sheet } from "./practice-sheet";
import type { PracticeText } from "./practice-text";

const RIGHT = "M31 6C15 5 5 17 6 32c1 14 13 23 27 21 14-2 22-13 20-26C51 14 41 6 27 8";
const WRONG = "M12 32l12 17L52 8";
type Row = { id: string; color: number; mark: Mark; ja: ReactNode; note: ReactNode };

export function PracticeResult({ T, title, card, rows, right, left, onOpen, onRedo, onFresh }: { T: PracticeText; title: string; card: boolean; rows: Row[]; right: number; left: number; onOpen: ((i: number) => void) | null; onRedo: (ids: string[]) => void | Promise<void>; onFresh: () => void }) {
  const { name } = useContext(ClassPracticeContext);
  const [failed, setFailed] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  const wrong = rows.map((r, i) => ({ ...r, i })).filter((r) => r.mark === false);
  return (
    <div className="mpr-result" data-testid="practice-result">
      <div className="mpr-desk">
        <Sheet T={T} title={title} name={name} count={rows.length} foot={<span>{T.stamp}</span>}>
          {rows.map((r, i) => (
            <li key={r.id} className={`mpr-c${r.color}`}>
              {i + 1}
              {r.mark !== undefined && (
                <svg viewBox="0 0 60 60" role="img" aria-label={r.mark ? T.isRight : T.isWrong}>
                  <path d={r.mark ? RIGHT : WRONG} />
                </svg>
              )}
            </li>
          ))}
        </Sheet>
      </div>
      <div>
        <h2 ref={head} tabIndex={-1} data-testid="practice-score">
          {fill(card ? T.scoreCard : T.score, { a: right, n: rows.length })}
        </h2>
        <p className="mpr-lead">{left ? fill(T.left, { n: left }) : wrong.length ? (card ? T.keptCards : T.keptWrong) : T.allRight}</p>
        {wrong.length > 0 && (
          <>
            <h3>{T.lookAgain}</h3>
            <ul className="mpr-again">
              {wrong.map((r) => (
                <li key={r.id}>
                  <i>{r.i + 1}</i>
                  <span>
                    <span className="mpr-jp" lang="ja">
                      {r.ja}
                    </span>
                    {r.note}
                  </span>
                  {onOpen && (
                    <button type="button" className="scr-small" onClick={() => onOpen(r.i)} data-testid="practice-open-wrong">
                      {T.open}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mpr-actions">
          {wrong.length > 0 && (
            <button
              type="button"
              className="mpr-btn"
              onClick={() => {
                setFailed(false);
                Promise.resolve(onRedo(wrong.map((r) => r.id))).catch(() => setFailed(true));
              }}
              data-testid="practice-redo"
            >
              {fill(card ? T.redoCards : T.redo, { n: wrong.length })}
            </button>
          )}
          <button type="button" className="mpr-btn is-line" onClick={onFresh} data-testid="practice-fresh">
            {T.fresh}
          </button>
        </div>
        {failed && <p role="alert">{T.failed}</p>}
        <div className="mpr-note">
          <span>
            <b>{T.examTitle}</b>
            <br />
            {T.examNote}
          </span>
          <Link href="/exam?type=prep#pilih" className="mpr-btn is-line" data-testid="practice-to-exam">
            {T.examOpen}
          </Link>
        </div>
      </div>
    </div>
  );
}
