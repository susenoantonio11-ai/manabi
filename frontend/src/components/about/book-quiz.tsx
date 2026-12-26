"use client";

/** Latihan kata dari satu bagian buku (docs/138): bergantian mendengar lalu mencocokkan tulisan, dan membaca lalu memilih artinya. */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import type { BookPart } from "./book-player";
import type { CurriculumText } from "./curriculum-text";

type Words = BookPart["words"];
type Item = { word: number; options: number[] };
const JP = /[ぁ-ヿ一-龯]/;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const make = (words: Words): Item[] =>
  shuffle(words.map((_, i) => i)).map((word) => {
    // Kata yang artinya sama tidak boleh menjadi pilihan lain
    const others = shuffle(words.flatMap((w, i) => (i !== word && w[1] !== words[word][1] && w[0] !== words[word][0] ? [i] : [])));
    return { word, options: shuffle([word, ...others.slice(0, 3)]) };
  });

export function BookQuiz({ T, words, say, onClose }: { T: CurriculumText; words: Words; say: (clip: string) => Promise<boolean>; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState(() => make(words));
  const [at, setAt] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const [missed, setMissed] = useState<number[]>([]);
  const item = items[at];
  const listen = at % 2 === 0;

  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    if (item && listen) void say(words[item.word][2]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat soalnya berganti
  }, [item]);

  async function pick(option: number) {
    if (right) return;
    if (option !== item.word) {
      setWrong((w) => [...w, option]);
      if (!missed.includes(item.word)) setMissed((m) => [...m, item.word]);
      return;
    }
    setRight(true);
    await say(words[item.word][2]);
    if (!dialog.current) return;
    setRight(false);
    setWrong([]);
    setAt((n) => n + 1);
  }

  return (
    <dialog ref={dialog} className="cu-quiz" onClose={onClose} aria-labelledby="cu-quiz-title" data-testid="cu-quiz">
      <header>
        <h2 id="cu-quiz-title">{T.quizTitle}</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label={T.close}>
          <X aria-hidden />
        </button>
      </header>
      {item ? (
        <>
          <p>
            <b>{fill(T.quizCount, { i: at + 1, n: items.length })}</b> {listen ? T.quizListen : T.quizRead}
          </p>
          {listen ? (
            <button type="button" className="cu-quiz-play" onClick={() => void say(words[item.word][2])}>
              {T.quizPlay}
            </button>
          ) : (
            <p className="cu-quiz-word" lang="ja" translate="no">
              {words[item.word][0]}
            </p>
          )}
          <div className="cu-quiz-options">
            {item.options.map((o) => (
              <button key={o} type="button" className={right && o === item.word ? "is-right" : wrong.includes(o) ? "is-wrong" : undefined} onClick={() => void pick(o)} data-ok={o === item.word}>
                {listen && JP.test(words[o][0]) ? (
                  <>
                    <span lang="ja" translate="no">
                      {words[o][0]}
                    </span>
                    <small>{words[o][1]}</small>
                  </>
                ) : (
                  words[o][1]
                )}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="cu-quiz-end">
          <p>
            {missed.length ? fill(T.quizSome, { a: items.length - missed.length, n: items.length }) : fill(T.quizAll, { n: items.length })}{" "}
            {missed.length > 0 && (
              <span lang="ja" translate="no">
                {missed.map((m) => words[m][0]).join("、")}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setItems(make(words));
              setMissed([]);
              setAt(0);
            }}
          >
            {T.quizAgain}
          </button>
        </div>
      )}
    </dialog>
  );
}
