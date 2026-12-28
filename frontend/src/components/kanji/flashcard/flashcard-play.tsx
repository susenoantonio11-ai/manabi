"use client";

/** Jalannya putaran, sama di Kanji Flashcard (docs/167) dan Vocabulary Flashcard (docs/171): waktu, tombol papan ketik, antrean kartu, Lupa dan Ingat. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { FullButton, useFullView } from "@/components/exam/full-view";
import { useStudyPresence } from "@/components/my-learning/presence";
import { Dots, type Answer } from "./flashcard-deck";
import { useFlashText } from "./flashcard-text";

const TICK = 100;

export type Turn = ReturnType<typeof useTurn>;
/** Satu giliran. Pemakainya dipasang ulang (key) setiap giliran, jadi waktu dan sisi kartunya selalu mulai dari awal. ready = false menahan waktunya. */
export function useTurn(seconds: number, onAnswer: (a: Answer) => void, ready = true) {
  const [spent, setSpent] = useState(0);
  const [turned, setTurned] = useState(false);
  const open = turned || (seconds > 0 && spent >= seconds * 1000);

  // Waktu berhenti selama tab ini tidak dilihat
  useEffect(() => {
    if (open || !ready) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const step = Math.min(now - last, 1000);
      last = now;
      if (document.visibilityState === "visible") setSpent((x) => x + step);
    }, TICK);
    return () => clearInterval(timer);
  }, [open, ready]);

  const answer = useCallback((ok: boolean) => onAnswer({ ok, seconds: seconds ? Math.min(spent / 1000, seconds) : spent / 1000 }), [onAnswer, seconds, spent]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input, select, textarea, [role=dialog], [role=menu]")) return;
      if (e.key === " ") {
        // Tombol lain yang sedang difokus tetap menerima spasinya sendiri
        if ((e.target as Element).closest?.("a, button")) return;
        e.preventDefault();
        setTurned(true);
      } else if (open && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        answer(e.key === "ArrowRight");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, answer]);
  return { open, spent, seconds, flip: () => setTurned(true), answer };
}

export function TimeLine({ turn: { seconds, spent } }: { turn: Turn }) {
  return seconds > 0 ? (
    <i className="kf-time" aria-hidden>
      <b style={{ transform: `scaleX(${Math.max(0, 1 - spent / (seconds * 1000))})` }} />
    </i>
  ) : null;
}

/** Di bawah kartu: ajakan menebak, lalu Lupa atau Ingat. next = hari sampai muncul lagi bila diingat, null = jadwalnya tetap. */
export function Foot({ turn: { open, spent, seconds, flip, answer }, next, say, lesson }: { turn: Turn; next: number | null; say: string; lesson: { href: string; text: string } }) {
  const T = useFlashText();
  if (open)
    return (
      <div className="kf-foot">
        <div className="kf-ans">
          <button type="button" className="is-no" onClick={() => answer(false)} data-testid="flashcard-forgot">
            <b>{T.forgot}</b>
            {T.forgotNote}
          </button>
          <button type="button" className="is-yes" onClick={() => answer(true)} data-testid="flashcard-got">
            <b>{T.got}</b>
            {next === null ? T.same : next <= 1 ? T.tomorrow : fill(T.inDays, { n: next })}
          </button>
        </div>
        <p className="kf-under">
          <span className="kf-keys">
            <kbd>←</kbd> {T.keys[0]} <kbd>→</kbd> {T.keys[1]}
          </span>
          <a className="kf-line" href={lesson.href} target="_blank" rel="noopener" data-testid="flashcard-lesson">
            {T.lesson} <span lang="ja">{lesson.text}</span>
          </a>
        </p>
      </div>
    );
  return (
    <div className="kf-foot">
      <div className="kf-ask">
        <p>
          <b>{say}</b>
          <br />
          {seconds ? fill(T.turnsIn, { n: Math.max(1, Math.ceil(seconds - spent / 1000)) }) : T.tap}
        </p>
        <button type="button" className="kf-cta" onClick={flip} data-testid="flashcard-turn">
          {T.turn}
        </button>
      </div>
      <p className="kf-under">
        <span className="kf-keys">
          <kbd>{T.space}</kbd> {T.turn}
        </span>
      </p>
    </div>
  );
}

export type RoundProps<C> = { cards: C[]; /** Level dan paketnya. */ name: string; nextOf: (k: C) => number | null; onGrade: (k: C, ok: boolean) => void; onDone: (answers: Answer[]) => void; onQuit: () => void };
export type TurnProps<C> = { k: C; /** Kartu di belakangnya. */ left: number; /** Kartu berikutnya di antrean. */ after?: C; next: number | null; onAnswer: (a: Answer) => void };

/** Satu putaran. Kartu yang dijawab lupa kembali ke belakang sampai diingat, hasilnya memakai jawaban pertama. */
export function RoundFrame<C>({ cards, name, label, nextOf, onGrade, onDone, onQuit, tools, note, children }: RoundProps<C> & { label: string; /** Tombol tambahan di samping Layar penuh. */ tools?: ReactNode; /** Pemberitahuan di bawah kartu. */ note?: ReactNode; children: (turn: TurnProps<C>, key: number) => ReactNode }) {
  const T = useFlashText();
  const [run, setRun] = useState<{ queue: number[]; answers: (Answer | undefined)[]; turn: number }>(() => ({ queue: cards.map((_, i) => i), answers: [], turn: 0 }));
  const view = useFullView();
  const top = useRef<HTMLDivElement>(null);
  useStudyPresence("cards");
  useEffect(() => {
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, []);

  const now = run.queue[0];
  const answered = run.answers.filter(Boolean).length;
  const onAnswer = useCallback(
    (a: Answer) => {
      const answers = [...run.answers];
      answers[now] ??= a;
      onGrade(cards[now], a.ok);
      const queue = a.ok ? run.queue.slice(1) : [...run.queue.slice(1), now];
      if (queue.length) setRun({ queue, answers, turn: run.turn + 1 });
      else onDone(answers as Answer[]);
    },
    [run, now, cards, onGrade, onDone],
  );
  return (
    <div className={`kf-play${view.on ? " is-fullview" : ""}`} ref={top} tabIndex={-1} data-testid="flashcard-round">
      <div className="lp-wrap kf-bar">
        <button type="button" className="kf-line" onClick={onQuit} data-testid="flashcard-quit">
          {T.quit}
        </button>
        <span className="kf-name">{name}</span>
        <Dots total={cards.length} answers={run.answers} now={now} />
        <span className="kf-count" data-testid="flashcard-count">
          {answered < cards.length ? fill(T.count, { x: answered + 1, n: cards.length }) : fill(T.again, { n: run.queue.length })}
        </span>
        {tools}
        <FullButton view={view} className="kf-full" />
      </div>
      <CollectZone source={{ module: "library", label }} className="kf-stage">
        {children({ k: cards[now], left: run.queue.length - 1, after: cards[run.queue[1]], next: nextOf(cards[now]), onAnswer }, run.turn)}
        {note}
      </CollectZone>
    </div>
  );
}
