"use client";

/**
 * Latihan suara Daily Conversation Class (docs/116), dipakai di contoh halaman /practice/choukai, di papan Percakapan Interaktif, dan
 * di tab Latihan Smart Classroom: menirukan, jawab cepat, dan dikte angka. Suaranya rekaman tetap di /public/choukai.
 */
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { NUMBERS, QUICK, type Cut, type NumberKind, type Talk } from "./choukai-master-data";
import type { ChoukaiMasterText } from "./choukai-master-text";
import { PlayButton, Wave, type VoicePlayer } from "./choukai-play";

type Common = { T: ChoukaiMasterText; player: VoicePlayer };

export function SlowButton({ T, player }: Common) {
  return (
    <button type="button" className="cm-btn" aria-pressed={player.slow} onClick={player.toggleSlow} data-testid="choukai-slow">
      {player.slow ? T.normal : T.slow}
    </button>
  );
}

export const PlayError = ({ T, player }: Common) =>
  player.failed ? (
    <p className="cm-error" role="alert" data-testid="choukai-sound-error">
      {T.failed}
    </p>
  ) : null;

/** Menirukan: hurufnya menguning mengikuti suara. */
export function Shadow({ T, player, talk, translations }: Common & { talk: Talk; translations: string[] }) {
  const [at, setAt] = useState(talk.lines.length - 1);
  const letters = [...talk.lines[at]];
  const series = `shadow-${talk.id}-${at}`;
  const on = player.now?.series === series ? player.now.progress : null;
  return (
    <div className="cm-shadow" data-testid="choukai-shadow">
      <p>{T.shadowAsk}</p>
      <div className="cm-nums" role="group" aria-label={T.pickLine}>
        {talk.lines.map((_, i) => (
          <button
            key={i}
            type="button"
            className="cm-btn"
            aria-pressed={i === at}
            aria-label={fill(T.sentenceN, { n: i + 1 })}
            onClick={() => {
              player.stop();
              setAt(i);
            }}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p className="cm-shadow-line" lang="ja">
        {letters.map((x, i) => (
          <span key={i} className={on !== null && i / letters.length <= on ? "is-said" : undefined}>
            {x}
          </span>
        ))}
      </p>
      {translations[at] && <p>{translations[at]}</p>}
      <div className="cm-row">
        <button type="button" className="cm-btn is-main" onClick={() => player.toggle(series, [talk.cuts[at]])} data-testid="choukai-shadow-play">
          {on === null ? T.playShadow : T.stopAll}
        </button>
        <SlowButton T={T} player={player} />
      </div>
      <PlayError T={T} player={player} />
    </div>
  );
}

/** Nilai akhir satu putaran latihan. */
function Result({ T, right, total, onAgain, testId }: { T: ChoukaiMasterText; right: number; total: number; onAgain: () => void; testId: string }) {
  return (
    <div className="cm-result" role="status" data-testid={testId}>
      <b>{fill(T.result, { a: right, n: total })}</b>
      <button type="button" className="cm-btn" onClick={onAgain}>
        {T.again}
      </button>
    </div>
  );
}

/** Jawab cepat (即時応答). count = berapa nomor yang dipakai. */
export function QuickResponse({ T, player, count = QUICK.length }: Common & { count?: number }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const restart = () => {
    player.stop();
    setAt(0);
    setPicked(null);
    setRight(0);
  };
  if (at >= count) return <Result T={T} right={right} total={count} onAgain={restart} testId="choukai-quick-result" />;
  const q = QUICK[at];
  const shown = picked !== null;
  const all: Cut[] = [{ clip: q.clip }, ...q.replies.map((r) => ({ clip: r.clip }))];
  return (
    <div className="cm-ex" data-testid="choukai-quick">
      <p>{T.quickAsk}</p>
      {count > 1 && <p>{fill(T.itemOf, { n: at + 1, total: count })}</p>}
      <div className="cm-player">
        <PlayButton player={player} series={`quick-${at}`} cuts={all} label={T.sound} labels={T} testId="choukai-quick-play" />
        <b lang={shown ? "ja" : undefined}>{shown ? q.ask : T.quickListen}</b>
      </div>
      <ol className="cm-replies">
        {q.replies.map((r, i) => (
          <li key={r.clip} className={player.now?.series === `quick-${at}` && player.now.index === i + 1 ? "is-on" : undefined}>
            <PlayButton small player={player} series={r.clip} cuts={[{ clip: r.clip }]} label={fill(T.answerN, { n: i + 1 })} labels={T} />
            <button
              type="button"
              className={`cm-option${shown && i === q.answer ? " is-right" : shown && i === picked ? " is-wrong" : ""}`}
              aria-pressed={picked === i}
              onClick={() => {
                if (!shown && i === q.answer) setRight(right + 1);
                setPicked(i);
              }}
              data-testid={`choukai-quick-${i}`}
            >
              <b>{i + 1}</b>
              <span lang={shown ? "ja" : undefined}>{shown ? r.ja : T.quickPick}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="cm-say" aria-live="polite" data-testid="choukai-quick-why">
        {picked === null ? (
          T.quickHint
        ) : (
          <>
            <b>{picked === q.answer ? T.right : T.notYet}</b> {T.quick[at][picked]}
          </>
        )}
      </p>
      <PlayError T={T} player={player} />
      {shown && count > 1 && (
        <div className="cm-row">
          <button
            type="button"
            className="cm-btn is-main"
            onClick={() => {
              player.stop();
              setPicked(null);
              setAt(at + 1);
            }}
            data-testid="choukai-quick-next"
          >
            {at + 1 < count ? T.nextItem : T.seeResult}
          </button>
        </div>
      )}
    </div>
  );
}

/** Angka yang diketik, ditulis seperti aslinya: 1.800 円, 4:45, 9/20, 603 号室. */
function typed(kind: NumberKind, digits: string, locale: string) {
  if (kind === "yen") return digits && Number(digits).toLocaleString(locale);
  const split = digits.length > 2 && kind !== "room" ? [digits.slice(0, -2), digits.slice(-2)] : null;
  return split ? split.join(kind === "time" ? ":" : "/") : digits;
}
const UNIT: Record<NumberKind, string> = { yen: "円", time: "", date: "", room: "号室" };

export function NumberDictation({ T, player, locale, count = NUMBERS.length }: Common & { locale: string; count?: number }) {
  const [at, setAt] = useState(0);
  const [digits, setDigits] = useState("");
  const [state, setState] = useState<"typing" | "missed" | "right" | "shown">("typing");
  const [right, setRight] = useState(0);
  const go = (n: number) => {
    player.stop();
    setAt(n);
    setDigits("");
    setState("typing");
    if (n === 0) setRight(0);
  };
  if (at >= count) return <Result T={T} right={right} total={count} onAgain={() => go(0)} testId="choukai-numbers-result" />;
  const q = NUMBERS[at];
  const over = state === "right" || state === "shown";
  const type = (d: string) => {
    if (over || digits.length >= 6 || (d === "0" && !digits)) return;
    const next = digits + d;
    setDigits(next);
    if (next === q.digits) {
      // Hanya yang benar tanpa jawaban salah lebih dulu yang dihitung
      if (state === "typing") setRight(right + 1);
      setState("right");
    } else if (next.length >= q.digits.length) setState("missed");
  };
  return (
    <div className="cm-ex" data-testid="choukai-numbers" data-kind={q.kind}>
      <p>{T.numbersAsk[q.kind]}</p>
      <p>{fill(T.itemOf, { n: at + 1, total: count })}</p>
      <div className="cm-player">
        <PlayButton player={player} series={q.clip} cuts={[{ clip: q.clip }]} label={T.number} labels={T} testId="choukai-numbers-play" />
        <p className="cm-typed" aria-live="polite" data-testid="choukai-typed">
          {typed(q.kind, digits, locale)} <span lang="ja">{UNIT[q.kind]}</span>
        </p>
      </div>
      <div className="cm-keys" role="group" aria-label={T.digits}>
        {[..."1234567890"].map((d) => (
          <button key={d} type="button" className="cm-btn" disabled={over} onClick={() => type(d)} data-testid={`choukai-key-${d}`}>
            {d}
          </button>
        ))}
      </div>
      <p className="cm-say" aria-live="polite" data-testid="choukai-numbers-say">
        {state === "right" ? (
          <b>{fill(T.numberRight, { a: q.ja })}</b>
        ) : state === "shown" ? (
          <b>{fill(T.answerIs, { a: q.ja })}</b>
        ) : digits.length >= q.digits.length ? (
          T.numberWrong
        ) : (
          !digits && T.typeIt
        )}
      </p>
      <PlayError T={T} player={player} />
      <div className="cm-row">
        <button type="button" className="cm-btn" disabled={over || !digits} onClick={() => setDigits(digits.slice(0, -1))}>
          {T.erase}
        </button>
        {!over && (
          <button type="button" className="cm-btn" onClick={() => setState("shown")} data-testid="choukai-numbers-show">
            {T.showAnswer}
          </button>
        )}
        {(over || at + 1 < count) && (
          <button type="button" className="cm-btn is-main" disabled={!over} onClick={() => go(at + 1)} data-testid="choukai-numbers-next">
            {at + 1 < count ? T.nextItem : T.seeResult}
          </button>
        )}
      </div>
    </div>
  );
}

/** Papan angka untuk satu nomor di tab Latihan. Hanya yang benar tanpa jawaban salah lebih dulu yang dihitung benar. */
export function NumberPad({ T, q, locale, done, answered }: { T: ChoukaiMasterText; q: (typeof NUMBERS)[number]; locale: string; done: (right: boolean) => void; answered: boolean }) {
  const [digits, setDigits] = useState("");
  const [missed, setMissed] = useState(false);
  const type = (d: string) => {
    if (answered || digits.length >= 6 || (d === "0" && !digits)) return;
    const next = digits + d;
    setDigits(next);
    if (next === q.digits) done(!missed);
    else if (next.length >= q.digits.length) setMissed(true);
  };
  return (
    <div className="cm-ex" data-testid="choukai-numbers" data-kind={q.kind} data-answer={answered ? q.digits : undefined}>
      <p className="cm-typed" aria-live="polite" data-testid="choukai-typed">
        {typed(q.kind, digits, locale)} <span lang="ja">{UNIT[q.kind]}</span>
      </p>
      <div className="cm-keys" role="group" aria-label={T.digits}>
        {[..."1234567890"].map((d) => (
          <button key={d} type="button" className="cm-btn" disabled={answered} onClick={() => type(d)} data-testid={`choukai-key-${d}`}>
            {d}
          </button>
        ))}
      </div>
      {!answered && (
        <>
          <p className="cm-say" aria-live="polite" data-testid="choukai-numbers-say">
            {digits.length >= q.digits.length ? T.numberWrong : !digits && T.typeIt}
          </p>
          <div className="cm-row">
            <button type="button" className="cm-btn" disabled={!digits} onClick={() => setDigits(digits.slice(0, -1))}>
              {T.erase}
            </button>
            <button type="button" className="cm-btn" onClick={() => done(false)} data-testid="choukai-numbers-show">
              {T.showAnswer}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** Percakapan per baris: tanpa teks tampil gelombangnya, dengan teks tampil kalimat dan artinya. */
export function TalkLines({ T, player, talk, translations, text, marks, onMark }: Common & { talk: Talk; translations: string[]; text: boolean; marks?: boolean[]; onMark?: (i: number) => void }) {
  const whole = player.now?.series === `talk-${talk.id}` ? player.now.index : -1;
  return (
    <ol className="cm-lines">
      {talk.lines.map((ja, i) => (
        <li key={i} className={whole === i ? "is-on" : undefined}>
          <PlayButton small player={player} series={`line-${talk.id}-${i}`} cuts={[talk.cuts[i]]} label={fill(T.line, { n: i + 1 })} labels={T} testId={`choukai-line-${i}`} />
          {text ? (
            <span className="cm-line-text">
              <b lang="ja">{ja}</b>
              {translations[i] && <small>{translations[i]}</small>}
            </span>
          ) : (
            <Wave player={player} cut={talk.cuts[i]} bars={60} />
          )}
          {onMark && (
            <button type="button" className="cm-btn cm-mark" aria-pressed={!!marks?.[i]} aria-label={`${T.caught}, ${fill(T.line, { n: i + 1 })}`} onClick={() => onMark(i)} data-testid={`choukai-mark-${i}`}>
              {T.caught}
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

export function PlayTalk({ T, player, talk }: Common & { talk: Talk }) {
  const on = player.now?.series === `talk-${talk.id}`;
  return (
    <>
      <button type="button" className="cm-btn is-main" onClick={() => player.toggle(`talk-${talk.id}`, talk.cuts)} data-testid="choukai-play-talk">
        {on ? T.stopAll : T.playAll}
      </button>
      {on && <span aria-live="polite">{fill(T.lineOf, { n: player.now!.index + 1, total: talk.lines.length })}</span>}
    </>
  );
}
